export enum SourceLanguage {
  ENGLISH = 'Pop Occidental (EN)',
  KOREAN = 'K-Pop (KR)',
  JAPANESE = 'J-Pop/Anime (JP)'
}

export enum TranspositionMode {
  FULL_ES = '🅰️ FULL ESPAÑOL (Purista)',
  SPANGLISH = '🅱️ SPANGLISH (Urbano)'
}

export interface SearchResult {
  id: number;
  title: string;
  artist: string;
  album?: string;
  imageUrl?: string;
  url?: string; // Genius URL for scraping
}

export interface LyricOption {
  type: 'ROMANIZED' | 'ORIGINAL' | 'TRANSLATED';
  label: string;
  content: string;
  preview: string;
}

export interface LyricLine {
  id: string;
  original: string;
  adapted: string;
  originalSyllables: number;
  adaptedSyllables: number;
  isEnglishLock: boolean;
  rhymeNote: string;
}

export interface LyricSection {
  id: string;
  name: string;
  lines: LyricLine[];
}

export interface BackgroundContext {
  summary: string;
  mood: string;
  singerPerspective: string;
  culturalNotes: string;
}

export interface SongData {
  title: string;
  artist: string;
  detectedLanguage: string;
  activeEngine: string;
  backgroundContext: BackgroundContext;
  sections: LyricSection[];
}

export interface ProcessingState {
  step: 'idle' | 'searching' | 'fetching_versions' | 'selecting_version' | 'reviewing' | 'adapting' | 'done';
  progress: number;
  searchResults: SearchResult[] | null;
  lyricOptions: LyricOption[] | null;
  rawLyrics: string | null;
  selectedSongData: { title: string; artist: string } | null;
  error: string | null;
  result: SongData | null;
}

export interface TranspositionRequest {
  lyrics: string;
  language: SourceLanguage;
  mode: TranspositionMode;
}