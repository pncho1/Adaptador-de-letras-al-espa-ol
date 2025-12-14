import React, { useState, useEffect } from 'react';
import { Search, Music, Settings, Sparkles, Globe, Zap, ArrowRight, Loader2, ListMusic, PenTool, ClipboardEdit, FileText, CloudOff, AlertTriangle, Key } from 'lucide-react';
import { SourceLanguage, TranspositionMode, SearchResult, ProcessingState } from '../types';
import { LANGUAGE_OPTIONS, MODE_OPTIONS } from '../constants';

interface InputConsoleProps {
  geniusToken: string;
  onSaveToken: (token: string) => void;
  onSearch: (query: string) => void;
  onFetchLyrics: (song: SearchResult) => void;
  onConfirmLyrics: (title: string, artist: string, lyrics: string, lang: SourceLanguage, mode: TranspositionMode) => void;
  onCancel: () => void;
  state: ProcessingState;
}

const InputConsole: React.FC<InputConsoleProps> = ({ geniusToken, onSaveToken, onSearch, onFetchLyrics, onConfirmLyrics, onCancel, state }) => {
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState<SourceLanguage>(SourceLanguage.ENGLISH);
  const [mode, setMode] = useState<TranspositionMode>(TranspositionMode.FULL_ES);
  const [showSettings, setShowSettings] = useState(false);
  const [showTokenInput, setShowTokenInput] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  
  const [editableLyrics, setEditableLyrics] = useState('');
  
  const [isManualMode, setIsManualMode] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualArtist, setManualArtist] = useState('');

  // Initial check for token
  useEffect(() => {
    if (!geniusToken) {
      setShowTokenInput(true);
    } else {
      setTokenInput(geniusToken);
    }
  }, [geniusToken]);

  useEffect(() => {
    if (state.step === 'reviewing') {
      setEditableLyrics(state.rawLyrics || ''); 
    }
  }, [state.step, state.rawLyrics]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      onSearch(query);
    }
  };

  const handleTokenSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tokenInput.trim()) {
      onSaveToken(tokenInput.trim());
      setShowTokenInput(false);
    }
  };

  const handleConfirmReview = () => {
    if (state.selectedSongData && editableLyrics.trim()) {
      onConfirmLyrics(
        state.selectedSongData.title,
        state.selectedSongData.artist,
        editableLyrics,
        language,
        mode
      );
    }
  };

  const handleManualEntrySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualTitle && editableLyrics) {
      onConfirmLyrics(manualTitle, manualArtist || 'Desconocido', editableLyrics, language, mode);
    }
  };

  const getProgressLabel = () => {
    if (state.step === 'searching') return 'Buscando en Genius...';
    if (state.step === 'fetching_versions') return 'Extrayendo letra (Scraping)...';
    if (state.step === 'adapting') return 'Gemini IA: Adaptando...';
    return 'Listo';
  };

  // --- RENDER HELPERS ---

  const renderHeader = () => (
    <div className="mb-4 lg:mb-6">
      <h2 className="text-xl lg:text-2xl font-bold text-white mb-1 lg:mb-2 flex items-center gap-2">
        <Music className="text-lsec-accent" />
        Adaptador <span className="text-xs bg-lsec-accent/10 text-lsec-accent px-2 py-1 rounded border border-lsec-accent/20">PRO</span>
      </h2>
      <p className="text-slate-400 text-xs lg:text-sm leading-relaxed hidden lg:block">
        Integración Genius + Gemini Ultra.
      </p>
    </div>
  );

  const renderProgressBar = () => (
    <div className="mb-6 animate-in fade-in slide-in-from-top-2">
      <div className="flex justify-between text-xs font-mono text-lsec-accent mb-1 uppercase">
        <span>{getProgressLabel()}</span>
        <span>{state.progress}%</span>
      </div>
      <div className="h-1 w-full bg-slate-900 rounded-full overflow-hidden">
        <div 
          className="h-full bg-lsec-accent transition-all duration-500 ease-out shadow-[0_0_10px_#f97316]"
          style={{ width: `${state.progress}%` }}
        ></div>
      </div>
    </div>
  );

  const renderError = () => {
    if (!state.error) return null;
    const isNotFound = state.error.includes("No encontramos") || state.error.includes("No se pudo extraer");
    
    return (
      <div className={`mb-6 p-4 border rounded-xl flex items-start gap-3 animate-in slide-in-from-top-2 ${isNotFound ? 'bg-yellow-900/10 border-yellow-500/30' : 'bg-red-900/20 border-red-500/50'}`}>
        {isNotFound ? <CloudOff className="text-yellow-500 shrink-0 mt-0.5" size={18} /> : <AlertTriangle className="text-red-500 shrink-0 mt-0.5" size={18} />}
        <div className="text-sm">
          <strong className={`block font-bold mb-1 ${isNotFound ? 'text-yellow-400' : 'text-red-400'}`}>
            {isNotFound ? "Atención" : "Error"}
          </strong>
          <span className="text-slate-300">{state.error}</span>
        </div>
      </div>
    );
  };

  // --- VIEW: TOKEN SETUP ---
  if (showTokenInput) {
    return (
      <div className="bg-lsec-panel border border-slate-800 rounded-2xl p-6 shadow-2xl relative overflow-hidden flex flex-col h-auto">
        <div className="absolute top-0 left-0 w-full h-1 bg-yellow-500"></div>
        {renderHeader()}
        <div className="p-4 bg-slate-900 rounded-xl border border-slate-800 mb-6">
           <h3 className="text-yellow-500 font-bold mb-2 flex items-center gap-2">
             <Key size={18}/> Configuración Requerida
           </h3>
           <p className="text-slate-400 text-xs mb-4">
             Para usar el buscador, necesitas un <strong>Client Access Token</strong> de Genius API.
           </p>
           <form onSubmit={handleTokenSubmit}>
             <input
               type="text"
               value={tokenInput}
               onChange={(e) => setTokenInput(e.target.value)}
               placeholder="Pega tu Genius Access Token aquí..."
               className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-white text-xs font-mono mb-3 focus:border-yellow-500 outline-none"
             />
             <button 
               type="submit"
               disabled={!tokenInput.trim()}
               className="w-full bg-yellow-600 hover:bg-yellow-500 text-white font-bold py-2 rounded-lg text-sm transition-colors"
             >
               Guardar Configuración
             </button>
           </form>
           <p className="text-[10px] text-slate-600 mt-2 text-center">
             El token se guardará en tu navegador localmente.
           </p>
        </div>
      </div>
    );
  }

  // --- VIEW: REVIEW LYRICS ---
  if (state.step === 'reviewing') {
    return (
      <div className="bg-lsec-panel border border-lsec-accent/30 rounded-2xl p-4 lg:p-6 shadow-[0_0_30px_rgba(249,115,22,0.05)] relative overflow-hidden flex flex-col h-full lg:h-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-white font-bold flex items-center gap-2">
            <FileText size={18} className="text-lsec-accent" />
            <span className="hidden sm:inline">Verificar Letra</span>
            <span className="sm:hidden">Verificar</span>
          </h3>
          <span className="text-xs text-slate-500 uppercase tracking-wider">Paso 2/3</span>
        </div>

        {renderError()}

        <div className="bg-slate-900/50 border border-slate-800 rounded-lg p-3 mb-4 flex items-start gap-3">
          <div className="text-xs text-slate-400">
             Si hay errores de formato o etiquetas extrañas, corrígelos ahora.
          </div>
        </div>

        <div className="flex-grow relative mb-4 h-full min-h-[30vh]">
          <textarea
            value={editableLyrics}
            onChange={(e) => setEditableLyrics(e.target.value)}
            className="w-full h-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-sm font-mono text-slate-300 focus:border-lsec-accent focus:ring-1 focus:ring-lsec-accent outline-none resize-none custom-scrollbar leading-relaxed placeholder:text-slate-700"
            placeholder="Esperando letra..."
            autoFocus={!editableLyrics}
          />
        </div>

        <div className="flex gap-3 flex-col sm:flex-row pb-safe">
          <button 
            onClick={onCancel}
            className="px-4 py-3 rounded-xl border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors text-sm font-medium w-full sm:w-auto"
          >
            Cancelar
          </button>
          <button 
            onClick={handleConfirmReview}
            disabled={!editableLyrics.trim() || editableLyrics.length < 50}
            className="flex-grow bg-lsec-accent hover:bg-orange-500 text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
          >
            <Sparkles size={18} fill="currentColor" />
            ANALIZAR
          </button>
        </div>
      </div>
    );
  }

  // --- VIEW: MANUAL ENTRY ---
  if (isManualMode) {
    return (
      <div className="bg-lsec-panel border border-slate-800 rounded-2xl p-4 lg:p-6 h-full lg:h-auto flex flex-col">
        {renderHeader()}
        {renderError()}
        <form onSubmit={handleManualEntrySubmit} className="flex flex-col gap-4 flex-grow animate-in slide-in-from-right-4">
           <div className="flex justify-between items-center mb-2">
              <h3 className="text-white font-bold flex items-center gap-2"><PenTool size={16}/> Entrada Manual</h3>
              <button type="button" onClick={() => setIsManualMode(false)} className="text-xs text-slate-500 hover:text-white">Volver</button>
           </div>
           
           <input 
             placeholder="Título de la Canción" 
             value={manualTitle}
             onChange={e => setManualTitle(e.target.value)}
             className="bg-slate-900 border border-slate-700 rounded-lg p-3 text-white focus:border-lsec-accent outline-none transition-colors text-sm"
             required
           />
           <input 
             placeholder="Artista" 
             value={manualArtist}
             onChange={e => setManualArtist(e.target.value)}
             className="bg-slate-900 border border-slate-700 rounded-lg p-3 text-white focus:border-lsec-accent outline-none transition-colors text-sm"
           />
           <div className="flex-grow min-h-[30vh]">
             <textarea 
               placeholder="Pega la letra original aquí..." 
               value={editableLyrics}
               onChange={e => setEditableLyrics(e.target.value)}
               className="w-full h-full bg-slate-900 border border-slate-700 rounded-lg p-4 text-white focus:border-lsec-accent outline-none resize-none font-mono text-xs transition-colors"
               required
             />
           </div>
           
           <button
            type="submit"
            className="w-full py-4 bg-lsec-accent text-white font-bold rounded-xl mt-4 hover:bg-orange-500 shadow-lg shadow-orange-500/20 transition-all active:scale-[0.98] pb-safe"
           >
             <Sparkles size={16} className="inline mr-2"/> PROCESAR
           </button>
        </form>
      </div>
    );
  }

  // --- VIEW: DEFAULT (Search & Results) ---
  return (
    <div className="bg-lsec-panel border border-slate-800 rounded-2xl p-4 lg:p-8 shadow-2xl relative overflow-hidden flex flex-col h-full lg:h-[calc(100vh-8rem)] transition-all">
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-lsec-accent to-red-600"></div>
      
      {renderHeader()}
      {renderError()}
      {(state.step === 'searching' || state.step === 'fetching_versions' || state.step === 'adapting') && renderProgressBar()}

      {/* SEARCH RESULTS LIST */}
      {state.searchResults && state.step === 'idle' ? (
        <div className="flex flex-col gap-4 animate-in fade-in slide-in-from-right-4 flex-grow overflow-hidden min-h-[300px]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-300 uppercase flex items-center gap-2">
              <ListMusic size={16} /> Resultados
            </h3>
            <button 
              onClick={onCancel} 
              className="text-xs text-slate-500 hover:text-white px-2 py-1"
            >
              Cancelar
            </button>
          </div>
          
          <div className="space-y-3 overflow-y-auto custom-scrollbar pr-2 flex-grow pb-safe">
            {state.searchResults.map((song, idx) => (
              <button
                key={idx}
                onClick={() => onFetchLyrics(song)}
                className="w-full text-left bg-slate-900/50 hover:bg-slate-800 border border-slate-800 hover:border-lsec-accent p-3 rounded-xl transition-all group relative active:scale-[0.99] flex gap-3 lg:gap-4 items-center"
              >
                {/* Cover Art */}
                <div className="w-12 h-12 lg:w-16 lg:h-16 bg-slate-950 rounded-lg shrink-0 overflow-hidden border border-slate-800">
                  {song.imageUrl ? (
                    <img src={song.imageUrl} alt={song.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-700">
                      <Music size={24}/>
                    </div>
                  )}
                </div>

                <div className="flex-grow min-w-0">
                  <div className="font-bold text-white text-sm lg:text-base group-hover:text-lsec-accent transition-colors truncate">
                    {song.title}
                  </div>
                  <div className="text-slate-400 text-xs lg:text-sm truncate">{song.artist}</div>
                </div>
                
                <ArrowRight className="text-slate-700 group-hover:text-lsec-accent transition-colors shrink-0 mr-2" size={16} />
              </button>
            ))}
            
            <button 
              onClick={() => setIsManualMode(true)}
              className="w-full p-4 rounded-xl border border-dashed border-slate-700 text-slate-500 hover:text-white hover:border-lsec-accent hover:bg-slate-900/30 transition-all text-sm flex items-center justify-center gap-2 mt-2"
            >
              <PenTool size={14} /> Entrada Manual
            </button>
          </div>
        </div>
      ) : (
        /* SEARCH FORM */
        <form onSubmit={handleSearchSubmit} className="flex flex-col gap-4 lg:gap-6 flex-grow">
          <div className="relative group">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <Search className="text-slate-500 group-focus-within:text-lsec-accent transition-colors" size={20} />
            </div>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar canción..."
              disabled={state.step !== 'idle' && state.step !== 'done'}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl py-4 pl-12 pr-4 text-white placeholder-slate-500 focus:outline-none focus:border-lsec-accent focus:ring-1 focus:ring-lsec-accent transition-all text-base lg:text-lg shadow-inner disabled:opacity-50"
            />
          </div>

          {/* Config Panel */}
          <div className="bg-slate-900/50 rounded-xl p-3 lg:p-4 border border-slate-800">
            <button 
              type="button"
              onClick={() => setShowSettings(!showSettings)}
              className="flex items-center gap-2 text-sm text-slate-300 hover:text-white transition-colors w-full justify-between mb-0 py-1"
            >
              <span className="flex items-center gap-2">
                <Settings size={16} /> Configuración
              </span>
              <span className="text-xs bg-slate-800 px-2 py-1 rounded text-slate-400">
                {showSettings ? 'Ocultar' : 'Opciones'}
              </span>
            </button>

            {showSettings && (
              <div className="mt-4 space-y-4 animate-in fade-in slide-in-from-top-2 pt-2 border-t border-slate-800">
                <div className="space-y-2">
                  <label className="text-[10px] text-slate-500 uppercase font-bold tracking-wider flex items-center gap-1">
                    <Key size={10} /> Genius Token
                  </label>
                  <div className="flex gap-2">
                     <div className="flex-grow bg-slate-950 border border-slate-800 rounded px-3 py-2 text-xs text-slate-500 font-mono truncate">
                       {geniusToken ? `${geniusToken.substring(0, 10)}...` : 'No configurado'}
                     </div>
                     <button 
                        type="button"
                        onClick={() => setShowTokenInput(true)}
                        className="text-xs bg-slate-800 hover:bg-slate-700 text-white px-3 py-2 rounded border border-slate-700"
                     >
                        Cambiar
                     </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] text-slate-500 uppercase font-bold tracking-wider flex items-center gap-1">
                    <Zap size={10} /> Modo
                  </label>
                  <div className="grid grid-cols-1 gap-2">
                    {MODE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setMode(opt.value)}
                        className={`
                          px-3 py-2 lg:px-4 lg:py-3 text-sm rounded-lg text-left flex items-center justify-between transition-all border
                          ${mode === opt.value 
                            ? 'bg-slate-800 border-lsec-accent text-white shadow-lg' 
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-600'}
                        `}
                      >
                        <span className="font-medium">{opt.label.split('(')[0]}</span>
                        <span className="text-xs opacity-60 font-mono hidden sm:inline">{opt.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] text-slate-500 uppercase font-bold tracking-wider flex items-center gap-1">
                    <Globe size={10} /> Idioma Origen
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setLanguage(opt.value)}
                        className={`
                          px-3 py-1.5 text-xs rounded-full border transition-all
                          ${language === opt.value 
                            ? 'bg-lsec-accent/10 border-lsec-accent text-lsec-accent' 
                            : 'bg-slate-900 border-slate-700 text-slate-500 hover:border-slate-500'}
                        `}
                      >
                        {opt.label.split('(')[0]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex-grow"></div>
          
          <div className="flex flex-col gap-3 pb-safe">
            <button
              type="submit"
              disabled={!query.trim() || state.step !== 'idle' && state.step !== 'done'}
              className={`
                w-full py-4 font-bold text-base rounded-xl flex items-center justify-center gap-3 transition-all shadow-lg
                ${!query.trim() || state.step !== 'idle' && state.step !== 'done'
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700' 
                  : 'bg-gradient-to-r from-lsec-accent to-orange-500 text-white hover:to-orange-400 transform hover:scale-[1.02] active:scale-[0.98] border border-transparent shadow-orange-500/20'}
              `}
            >
              {state.step === 'searching' ? (
                <span className="animate-pulse flex items-center gap-2">
                  <Loader2 className="animate-spin" size={18} /> CONSULTANDO...
                </span>
              ) : (
                <>
                  <Search size={18} />
                  BUSCAR
                </>
              )}
            </button>
            
            <button 
              type="button"
              onClick={() => setIsManualMode(true)}
              className="text-xs text-slate-500 hover:text-lsec-accent transition-colors flex items-center justify-center gap-1 py-2"
            >
               <ClipboardEdit size={12}/> Entrada Manual
            </button>
          </div>
        </form>
      )
      }
    </div>
  );
};

export default InputConsole;