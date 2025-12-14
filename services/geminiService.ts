import { GoogleGenAI, HarmCategory, HarmBlockThreshold, Schema, Type } from "@google/genai";
import { LSEC_SYSTEM_INSTRUCTION, ALTERNATIVES_PROMPT } from "../constants";
import { SourceLanguage, TranspositionMode, SongData, SearchResult } from "../types";

const GEMINI_API_KEY = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

// Permissive safety settings for artistic content
const SAFETY_SETTINGS = [
  { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
];

// --- SCHEMAS ---

const backgroundContextSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING, description: "Resumen de 1 frase sobre el tema de la canción." },
    mood: { type: Type.STRING, description: "Ej: Melancólico, Energético, Sensual." },
    singerPerspective: { type: Type.STRING, description: "Perspectiva de género detectada." },
    culturalNotes: { type: Type.STRING, description: "Notas sobre jerga o contexto específico." }
  },
  required: ["summary", "mood", "singerPerspective"]
};

const lyricLineSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING, description: "Un UUID único." },
    original: { type: Type.STRING, description: "La letra original (o romanizada si es K-Pop)." },
    adapted: { type: Type.STRING, description: "La adaptación cantable en español." },
    literalTranslation: { type: Type.STRING, description: "Traducción literal para referencia de significado." },
    originalSyllables: { type: Type.INTEGER },
    adaptedSyllables: { type: Type.INTEGER },
    isEnglishLock: { type: Type.BOOLEAN },
    rhymeNote: { type: Type.STRING }
  },
  required: ["original", "adapted", "originalSyllables", "adaptedSyllables", "isEnglishLock", "rhymeNote", "literalTranslation"]
};

const lyricSectionSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING, description: "Un UUID único." },
    name: { type: Type.STRING, description: "Nombre estandarizado (ej: 'Coro', 'Estrofa 1')" },
    lines: { type: Type.ARRAY, items: lyricLineSchema }
  },
  required: ["name", "lines"]
};

const songDataSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    artist: { type: Type.STRING },
    detectedLanguage: { type: Type.STRING },
    activeEngine: { type: Type.STRING },
    backgroundContext: backgroundContextSchema,
    sections: { type: Type.ARRAY, items: lyricSectionSchema }
  },
  required: ["title", "artist", "sections", "backgroundContext"]
};

const alternativesSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    options: {
      type: Type.ARRAY,
      items: { type: Type.STRING, description: "Línea alternativa completa." }
    }
  }
};

// --- MAIN AI FUNCTIONS (ANALYSIS ONLY) ---

export const adaptManualLyrics = async (
  title: string,
  artist: string,
  rawLyrics: string,
  language: SourceLanguage,
  mode: TranspositionMode
): Promise<SongData> => {
  
  const cleanLyrics = rawLyrics.split('\n').filter(line => line.trim() !== '').join('\n');

  // Dynamic Instructions based on Mode
  const modeInstruction = mode === TranspositionMode.FULL_ES 
    ? `
    🔥 MODO ACTIVO: FULL ESPAÑOL (PURISTA) 🔥
    ADVERTENCIA CRÍTICA: El usuario ha exigido una adaptación 100% en Español.
    - ESTÁ PROHIBIDO dejar palabras en Inglés en el campo 'adapted'.
    - Traduce 'Baby', 'Yeah', 'Come on', 'Love', etc. por equivalentes naturales en Español.
    - Traduce los coros que estén en inglés originalmente. Busca la rima en español.
    - NO USES SPANGLISH BAJO NINGUNA CIRCUNSTANCIA.
    `
    : `
    ✨ MODO ACTIVO: SPANGLISH (URBANO) ✨
    - Mantén las frases en INGLÉS original si son ganchos (Hooks), estribillos o palabras clave ("Baby", "Okay", "Hey").
    - Traduce TODO lo que sea Coreano/Japonés/Chino al Español.
    - Integra el inglés gramaticalmente con el español (Code-switching natural).
    `;

  const prompt = `
  TAREA: PROCESAMIENTO Y ADAPTACIÓN DE LETRA PROVISTA (LSEC v10).
  METADATA: "${title}" - "${artist}" (${language}).
  
  ${modeInstruction}

  ENTRADA (FUENTE DE VERDAD):
  El usuario ha provisto la siguiente letra. NO LA INVENTES. ÚSALA:
  """
  ${cleanLyrics}
  """

  TU TRABAJO (3 FASES):
  1. **ANÁLISIS Y ROMANIZACIÓN:** 
     - Si la letra de entrada está en Hangul/Kanji/Japonés: Debes generar la ROMANIZACIÓN en el campo 'original' de cada línea.
     - Si la letra está en Inglés/Español: Usa la letra tal cual en el campo 'original'.
  
  2. **TRADUCCIÓN LITERAL:**
     - En el campo 'literalTranslation', pon qué significa la frase exactamente.
  
  3. **ADAPTACIÓN CANTABLE (Isocronía):**
     - En el campo 'adapted', crea la versión en Español siguiendo el MODO ACTIVO seleccionado.
  
  REGLAS ESTRICTAS:
  - NO RESUMAS. Procesa cada línea provista.
  - Mantén la estructura de secciones.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview", 
      contents: prompt,
      config: {
        systemInstruction: LSEC_SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: songDataSchema,
        temperature: 0.2, 
        safetySettings: SAFETY_SETTINGS,
      }
    });

    const text = response.text;
    if (!text) throw new Error("La IA no generó respuesta.");
    return JSON.parse(text) as SongData;
  } catch (error: any) {
    throw new Error(`Error en adaptación: ${error.message}`);
  }
};

export const getLineAlternatives = async (
  original: string,
  currentAdapted: string,
  targetSyllables: number,
  context: string
): Promise<string[]> => {
  const prompt = `
  Contexto: "${context}".
  Original: "${original}" (${targetSyllables} sílabas).
  Adaptación actual: "${currentAdapted}".
  
  Genera 3 alternativas cantables en Español con EXACTAMENTE ${targetSyllables} sílabas.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: prompt,
      config: {
        systemInstruction: ALTERNATIVES_PROMPT,
        responseMimeType: "application/json",
        responseSchema: alternativesSchema,
        temperature: 0.7,
        safetySettings: SAFETY_SETTINGS,
      }
    });

    const text = response.text;
    if (!text) return [];
    const data = JSON.parse(text);
    return data.options || [];
  } catch (error) {
    return ["Error generando alternativas."];
  }
};