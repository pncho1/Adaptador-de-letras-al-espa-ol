import React, { useState, useEffect } from 'react';
import { Copy, Music2, AlertCircle, Wand2, X, Check, Loader2, Hash, Info, User, BookOpen, ChevronDown } from 'lucide-react';
import { SongData, LyricLine, LyricSection } from '../types';
import { getLineAlternatives } from '../services/geminiService';

interface OutputDisplayProps {
  result: SongData | null;
  error: string | null;
  onUpdateSong: (updated: SongData) => void;
}

const countSyllables = (text: string): number => {
  const clean = text.toLowerCase().replace(/[.,!?;:]/g, '').trim();
  if (!clean) return 0;
  const vowels = 'aeiouáéíóúü';
  let count = 0;
  let isPrevVowel = false;
  
  for (let char of clean) {
    const isVowel = vowels.includes(char);
    if (isVowel && !isPrevVowel) {
      count++;
    }
    isPrevVowel = isVowel;
  }
  
  const lastChar = clean.slice(-1);
  if ('n s'.includes(lastChar) || vowels.includes(lastChar)) {
  } else {
    count++;
  }
  return Math.max(1, count);
};

const OutputDisplay: React.FC<OutputDisplayProps> = ({ result, error, onUpdateSong }) => {
  const [copied, setCopied] = useState(false);
  const [showContext, setShowContext] = useState(true);
  
  const [activeLineForAlt, setActiveLineForAlt] = useState<{line: LyricLine, sectionName: string} | null>(null);
  const [alternatives, setAlternatives] = useState<string[]>([]);
  const [isLoadingAlt, setIsLoadingAlt] = useState(false);

  const handleCopy = () => {
    if (result) {
      const text = result.sections.map(s => 
        `[${s.name}]\n` + s.lines.map(l => `${l.original}\n${l.adapted}`).join('\n')
      ).join('\n\n');
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleLineChange = (sectionIndex: number, lineIndex: number, newText: string) => {
    if (!result) return;
    
    const updatedSections = [...result.sections];
    const targetSectionName = updatedSections[sectionIndex].name;
    const targetLineIndex = lineIndex; 

    updatedSections.forEach(section => {
      if (section.name === targetSectionName && section.lines[targetLineIndex]) {
        section.lines[targetLineIndex] = {
          ...section.lines[targetLineIndex],
          adapted: newText,
          adaptedSyllables: countSyllables(newText)
        };
      }
    });

    onUpdateSong({ ...result, sections: updatedSections });
  };

  const handleFetchAlternatives = async (line: LyricLine, sectionName: string) => {
    setActiveLineForAlt({ line, sectionName });
    setAlternatives([]);
    setIsLoadingAlt(true);
    try {
      const alts = await getLineAlternatives(line.original, line.adapted, line.originalSyllables, sectionName);
      setAlternatives(alts);
    } catch (e) {
      console.error(e);
      setAlternatives(["Error generando opciones."]);
    } finally {
      setIsLoadingAlt(false);
    }
  };

  const applyAlternative = (text: string) => {
    if (!result || !activeLineForAlt) return;
    const sIdx = result.sections.findIndex(s => s.lines.some(l => l.id === activeLineForAlt.line.id));
    if (sIdx === -1) return;
    const section = result.sections[sIdx];
    const lIdx = section.lines.findIndex(l => l.id === activeLineForAlt.line.id);
    handleLineChange(sIdx, lIdx, text);
    setActiveLineForAlt(null); 
  };

  if (error) {
    return (
      <div className="bg-lsec-panel border border-red-900/30 rounded-2xl p-8 h-full flex flex-col items-center justify-center text-center">
         <div className="w-16 h-16 bg-red-900/20 rounded-full flex items-center justify-center mb-4 text-lsec-danger">
           <AlertCircle size={32} />
         </div>
         <h3 className="text-white font-bold text-xl mb-2">Error de Procesamiento</h3>
         <p className="text-slate-400 max-w-sm">{error}</p>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="bg-lsec-panel border border-slate-800 rounded-2xl p-8 h-full flex flex-col items-center justify-center text-center">
        <div className="w-20 h-20 bg-slate-900 rounded-full flex items-center justify-center mb-6 border border-slate-800 text-slate-700">
          <Music2 size={32} />
        </div>
        <h3 className="text-white font-bold text-lg mb-2">Estudio Vacío</h3>
        <p className="text-slate-500 text-sm max-w-xs">
          Busca una canción o ingresa la letra manualmente en la pestaña de Búsqueda.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row items-start gap-4 h-full relative">
      {/* MAIN PANEL */}
      <div className="flex-grow w-full bg-lsec-panel border border-slate-800 rounded-2xl shadow-2xl relative flex flex-col h-full overflow-hidden">
        
        {/* Header - Sticky */}
        <div className="bg-slate-900 p-4 lg:p-6 border-b border-slate-800 flex items-center justify-between sticky top-0 z-40 rounded-t-2xl shadow-md shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg lg:text-xl font-bold text-white tracking-tight truncate">{result.title}</h2>
            <div className="flex items-center gap-3 text-sm mt-1">
              <span className="text-lsec-accent font-medium truncate">{result.artist}</span>
              <span className="text-slate-400 text-xs hidden sm:inline">•</span>
              <span className="text-slate-400 text-xs hidden sm:inline">{result.sections.length} Secciones</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button 
              onClick={() => setShowContext(!showContext)}
              className={`p-2 lg:px-3 lg:py-2 rounded-lg text-sm font-medium border transition-colors flex items-center gap-2 ${showContext ? 'bg-slate-800 text-white border-slate-600' : 'bg-transparent text-slate-500 border-transparent hover:bg-slate-800'}`}
              title="Ver Contexto"
            >
              <BookOpen size={18}/> <span className="hidden lg:inline">Contexto</span>
            </button>
            <button 
              onClick={handleCopy}
              className="bg-slate-800 hover:bg-slate-700 text-white p-2 lg:px-4 lg:py-2 rounded-lg text-sm font-medium border border-slate-700 flex items-center gap-2"
              title="Copiar Todo"
            >
              {copied ? <Check size={18}/> : <Copy size={18} />}
              <span className="hidden lg:inline">{copied ? 'Copiado' : 'Copiar'}</span>
            </button>
          </div>
        </div>

        {/* Content - Scrollable */}
        <div className="flex-grow overflow-y-auto custom-scrollbar p-3 lg:p-4 bg-lsec-dark pb-32">
          
          {/* BACKGROUND CONTEXT CARD */}
          {showContext && result.backgroundContext && (
            <div className="max-w-3xl mx-auto mb-6 bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 rounded-xl p-4 lg:p-5 animate-in fade-in slide-in-from-top-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6">
                <div className="col-span-2">
                  <h4 className="text-lsec-accent text-xs font-bold uppercase tracking-wider mb-2 flex items-center gap-2">
                    <Info size={12}/> Significado
                  </h4>
                  <p className="text-slate-300 text-sm leading-relaxed">{result.backgroundContext.summary}</p>
                </div>
                <div className="flex md:flex-col gap-4 md:gap-3 md:border-l border-slate-800 md:pl-6 overflow-x-auto">
                   <div className="shrink-0">
                     <span className="text-xs text-slate-500 uppercase block font-bold">Vibe</span>
                     <span className="text-white text-sm">{result.backgroundContext.mood}</span>
                   </div>
                   <div className="shrink-0">
                     <span className="text-xs text-slate-500 uppercase block font-bold">Perspectiva</span>
                     <span className={`text-sm font-medium ${result.backgroundContext.singerPerspective.includes('Femenin') ? 'text-pink-400' : 'text-blue-400'}`}>
                       {result.backgroundContext.singerPerspective}
                     </span>
                   </div>
                </div>
              </div>
            </div>
          )}

          <div className="max-w-3xl mx-auto space-y-8 lg:space-y-12">
            {result.sections.map((section, sIdx) => (
              <div key={sIdx} className="space-y-3">
                <div className="sticky top-0 z-10 bg-lsec-dark/95 backdrop-blur-sm py-2 border-b border-slate-800/50 flex items-center gap-2">
                  <span className="w-1 h-4 bg-lsec-accent rounded-full"></span>
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                    {section.name}
                  </span>
                </div>
                
                {section.lines.map((line, lIdx) => {
                  const diff = line.originalSyllables - line.adaptedSyllables;
                  const isSafe = Math.abs(diff) <= 0;
                  const isAcceptable = Math.abs(diff) <= 1;

                  return (
                    <div key={lIdx} className="grid grid-cols-1 lg:grid-cols-12 gap-2 lg:gap-4 items-start group mb-4 lg:mb-0">
                      
                      {/* Original (RO) - Mobile: Top, Desktop: Left */}
                      <div className="lg:col-span-5 px-1 lg:pt-3">
                        <p className="text-slate-400 lg:text-slate-500 text-xs lg:text-sm font-medium leading-relaxed">{line.original}</p>
                        <div className="hidden lg:flex text-[10px] text-slate-700 font-mono mt-1 items-center gap-1">
                           <Hash size={10}/> {line.originalSyllables}
                        </div>
                      </div>

                      {/* Editing Area */}
                      <div className="lg:col-span-7 relative">
                        <div className={`
                          relative rounded-lg border transition-all p-1
                          ${line.isEnglishLock ? 'bg-blue-900/10 border-blue-500/20' : 
                            isSafe ? 'bg-slate-900/40 border-slate-800 focus-within:border-lsec-accent' : 
                            isAcceptable ? 'bg-yellow-900/10 border-yellow-500/30' : 'bg-red-900/10 border-red-500/30'}
                        `}>
                          <textarea
                            value={line.adapted}
                            onChange={(e) => handleLineChange(sIdx, lIdx, e.target.value)}
                            className={`w-full bg-transparent border-none focus:ring-0 p-2 text-base font-medium resize-none overflow-hidden h-auto leading-relaxed
                              ${line.isEnglishLock ? 'text-blue-300' : 'text-white'}
                            `}
                            rows={Math.max(1, Math.ceil(line.adapted.length / 35))}
                          />
                          
                          {/* Metrics Footer */}
                          <div className="flex items-center justify-between px-2 pb-1 mt-1">
                             <div className={`text-[10px] font-mono flex items-center gap-1 ${isSafe ? 'text-slate-500' : 'text-red-400 font-bold'}`}>
                                <Hash size={10}/> 
                                {line.adaptedSyllables} <span className="text-slate-700">/ {line.originalSyllables}</span>
                             </div>
                             
                             {!line.isEnglishLock && (
                               <button 
                                 onClick={() => handleFetchAlternatives(line, section.name)}
                                 className="text-slate-600 hover:text-lsec-accent transition-colors p-1.5 active:bg-slate-800 rounded"
                                 title="Sugerir alternativas"
                               >
                                 <Wand2 size={16} />
                               </button>
                             )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ALTERNATIVES PANEL (Drawer on Mobile, Sidebar on Desktop) */}
      {/* Overlay for mobile drawer */}
      {activeLineForAlt && (
        <div 
            className="lg:hidden fixed inset-0 bg-black/60 z-50 backdrop-blur-sm animate-in fade-in"
            onClick={() => setActiveLineForAlt(null)}
        />
      )}

      {/* The Panel Itself */}
      <div className={`
        fixed lg:sticky lg:top-0 z-50 lg:z-0
        bottom-0 left-0 right-0 lg:bottom-auto lg:left-auto lg:right-auto
        w-full lg:w-80 
        bg-lsec-panel border-t lg:border border-slate-800 
        rounded-t-2xl lg:rounded-2xl shadow-[0_-10px_40px_rgba(0,0,0,0.5)] lg:shadow-2xl 
        flex flex-col 
        transition-transform duration-300 ease-out
        max-h-[80vh] lg:max-h-[calc(100vh-2rem)]
        shrink-0
        ${activeLineForAlt ? 'translate-y-0' : 'translate-y-full lg:hidden'}
      `}>
        {/* Mobile Handle */}
        <div className="w-full flex justify-center pt-3 pb-1 lg:hidden" onClick={() => setActiveLineForAlt(null)}>
            <div className="w-12 h-1.5 bg-slate-700 rounded-full"></div>
        </div>

        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-lsec-panel lg:bg-slate-900 rounded-t-2xl sticky top-0 z-10">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Wand2 size={14} className="text-lsec-accent"/> Sugerencias IA
          </h3>
          <button onClick={() => setActiveLineForAlt(null)} className="text-slate-500 hover:text-white p-2">
            <X size={18} />
          </button>
        </div>
        
        {activeLineForAlt && (
            <div className="p-4 flex-grow overflow-y-auto custom-scrollbar pb-safe">
                <div className="mb-4 p-3 bg-slate-900/50 rounded border border-slate-800">
                <span className="text-[10px] text-slate-500 uppercase font-bold">Original ({activeLineForAlt.line.originalSyllables} síl)</span>
                <p className="text-slate-300 text-sm mt-1">{activeLineForAlt.line.original}</p>
                </div>

                {isLoadingAlt ? (
                <div className="py-8 text-center text-slate-500 flex flex-col items-center gap-3">
                    <Loader2 className="animate-spin text-lsec-accent" size={28} />
                    <span className="text-xs">Escaneando rimas...</span>
                </div>
                ) : (
                <div className="space-y-3">
                    {alternatives.map((alt, idx) => (
                    <button
                        key={idx}
                        onClick={() => applyAlternative(alt)}
                        className="w-full text-left p-4 lg:p-3 rounded-xl bg-slate-800/50 hover:bg-slate-700 border border-slate-700 hover:border-lsec-accent transition-all group active:scale-[0.98]"
                    >
                        <p className="text-base lg:text-sm text-white font-medium">{alt}</p>
                        <div className="flex justify-between items-center mt-2">
                        <span className="text-[10px] text-slate-500 font-mono">{countSyllables(alt)} sílabas</span>
                        <div className="flex items-center gap-1 text-[10px] text-lsec-accent opacity-100 lg:opacity-0 group-hover:opacity-100 transition-opacity">
                            USAR <Check size={10} />
                        </div>
                        </div>
                    </button>
                    ))}
                    {alternatives.length === 0 && <p className="text-xs text-slate-500 text-center">No se encontraron alternativas válidas.</p>}
                </div>
                )}
            </div>
        )}
      </div>
    </div>
  );
};

export default OutputDisplay;