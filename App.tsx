import React, { useState, useEffect } from 'react';
import { Search, PenTool, Download, Smartphone, LayoutGrid, X } from 'lucide-react';
import InputConsole from './components/InputConsole';
import OutputDisplay from './components/OutputDisplay';
import { adaptManualLyrics } from './services/geminiService';
import { searchGenius, scrapeGeniusLyrics } from './services/geniusService';
import { SourceLanguage, TranspositionMode, ProcessingState, SearchResult, SongData } from './types';

const GENIUS_TOKEN_KEY = 'LSEC_GENIUS_TOKEN';

type MobileTab = 'search' | 'editor';

const App: React.FC = () => {
  const [geniusToken, setGeniusToken] = useState<string>('');
  const [activeTab, setActiveTab] = useState<MobileTab>('search');
  const [isStandalone, setIsStandalone] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  
  const [state, setState] = useState<ProcessingState>({
    step: 'idle',
    progress: 0,
    searchResults: null,
    lyricOptions: null,
    rawLyrics: null,
    selectedSongData: null,
    error: null,
    result: null,
  });

  useEffect(() => {
    // 1. Load Token
    const storedToken = localStorage.getItem(GENIUS_TOKEN_KEY);
    if (storedToken) {
      setGeniusToken(storedToken);
    }

    // 2. Detect if running as APK / PWA (Standalone mode)
    const checkStandalone = () => {
      const isPWA = window.matchMedia('(display-mode: standalone)').matches;
      // @ts-ignore - iOS specific property
      const isIOSApp = window.navigator.standalone === true;
      if (isPWA || isIOSApp) {
        setIsStandalone(true);
      }
    };
    
    checkStandalone();
    window.addEventListener('resize', checkStandalone);

    // 3. Capture Android Install Prompt
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setInstallPrompt(e);
      console.log("Install prompt captured");
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    
    return () => {
        window.removeEventListener('resize', checkStandalone);
        window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleSaveToken = (token: string) => {
    setGeniusToken(token);
    localStorage.setItem(GENIUS_TOKEN_KEY, token);
  };

  const handleSearch = async (query: string) => {
    if (!geniusToken) {
      setState(prev => ({ ...prev, error: "Falta el Access Token de Genius." }));
      return;
    }

    setState(prev => ({ 
      ...prev, 
      step: 'searching', 
      progress: 20, 
      error: null, 
      searchResults: null,
      lyricOptions: null,
      result: null 
    }));
    
    try {
      const results = await searchGenius(query, geniusToken);
      setState(prev => ({ 
        ...prev, 
        step: 'idle', 
        progress: 100, 
        searchResults: results 
      }));
    } catch (err: any) {
      setState(prev => ({ ...prev, step: 'idle', progress: 0, error: err.message }));
    }
  };

  const handleSelectSong = async (song: SearchResult) => {
    setState(prev => ({ 
      ...prev, 
      step: 'fetching_versions', 
      progress: 10, 
      error: null,
      selectedSongData: { title: song.title, artist: song.artist },
      searchResults: null 
    }));
    
    const interval = setInterval(() => {
       setState(prev => ({...prev, progress: Math.min(prev.progress + 20, 90)}));
    }, 150);

    try {
      if (!song.url) throw new Error("URL de Genius no disponible para esta canción.");

      const scrapedLyrics = await scrapeGeniusLyrics(song.url);
      
      clearInterval(interval);
      
      if (scrapedLyrics) {
        setState(prev => ({
          ...prev,
          step: 'reviewing',
          progress: 100,
          rawLyrics: scrapedLyrics,
          error: null
        }));
      } else {
        setState(prev => ({
          ...prev,
          step: 'reviewing',
          progress: 100,
          rawLyrics: "", 
          error: "No se pudo extraer el texto. Pega la letra manual."
        }));
      }
      
    } catch (err: any) {
      clearInterval(interval);
      setState(prev => ({ 
        ...prev, 
        step: 'reviewing', 
        progress: 0, 
        rawLyrics: "",
        error: "Error: " + err.message 
      }));
    }
  };

  const handleConfirmAndAdapt = async (title: string, artist: string, lyrics: string, lang: SourceLanguage, mode: TranspositionMode) => {
    setState(prev => ({ ...prev, step: 'adapting', progress: 0, error: null }));
    
    const interval = setInterval(() => {
       setState(prev => ({...prev, progress: Math.min(prev.progress + 2, 95)}));
    }, 400);

    try {
      const result = await adaptManualLyrics(title, artist, lyrics, lang, mode);
      
      clearInterval(interval);
      setState({
        step: 'done',
        progress: 100,
        searchResults: null, 
        lyricOptions: null,
        rawLyrics: null,
        selectedSongData: null,
        error: null,
        result
      });
      
      // AUTO-SWITCH TO EDITOR TAB ON MOBILE
      setActiveTab('editor');

    } catch (err: any) {
      clearInterval(interval);
      setState(prev => ({ ...prev, step: 'reviewing', progress: 0, error: err.message }));
    }
  };

  const handleCancel = () => {
    setState({
      step: 'idle',
      progress: 0,
      searchResults: null,
      lyricOptions: null,
      rawLyrics: null,
      selectedSongData: null,
      error: null,
      result: null
    });
  }

  const handleUpdateSong = (updated: SongData) => {
    setState(prev => ({ ...prev, result: updated }));
  };

  // REAL INSTALLATION TRIGGER
  const handleInstallApp = async () => {
    if (installPrompt) {
      // Trigger native Android install
      installPrompt.prompt();
      const choiceResult = await installPrompt.userChoice;
      if (choiceResult.outcome === 'accepted') {
        console.log('User accepted the install prompt');
        setInstallPrompt(null);
      }
    } else {
      // Fallback for iOS or Desktop where prompt is not available
      setShowInstallHelp(true);
    }
  };

  return (
    <div className="min-h-screen bg-lsec-dark text-slate-200 font-sans selection:bg-lsec-accent selection:text-white flex flex-col overflow-hidden fixed inset-0">
      
      {/* --- HEADER --- */}
      <header className="border-b border-white/10 bg-lsec-panel/90 backdrop-blur-md z-50 shrink-0 h-16 flex items-center">
        <div className="w-full max-w-[1800px] mx-auto px-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-lsec-accent to-red-600 flex items-center justify-center text-white font-bold shadow-[0_0_15px_rgba(249,115,22,0.3)]">
              A
            </div>
            <h1 className="text-lg font-bold tracking-tight text-white hidden sm:block">
              Adaptador <span className="font-normal text-slate-400">Pro</span>
            </h1>
          </div>
          
          <div className="flex items-center gap-2">
            {!isStandalone && (
              <button 
                onClick={handleInstallApp}
                className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-full text-xs font-bold text-white transition-all active:scale-95"
              >
                <Smartphone size={14} className="text-lsec-accent"/>
                <span className="hidden sm:inline">Instalar App</span>
                <span className="sm:hidden">Instalar</span>
              </button>
            )}
            
            <span className="hidden sm:flex items-center gap-1.5 px-3 py-1 bg-slate-900 rounded-full border border-white/10 text-slate-400 text-xs font-medium">
               <span className="w-1.5 h-1.5 rounded-full bg-lsec-accent shadow-[0_0_5px_#f97316]"></span>
               GENIUS API
            </span>
          </div>
        </div>
      </header>

      {/* --- MAIN WORKSPACE (Scrollable Area) --- */}
      <main className="flex-grow w-full max-w-[1800px] mx-auto relative overflow-hidden">
        
        {/* Desktop: Grid Layout | Mobile: Conditional Rendering */}
        <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-6 lg:p-6">
          
          {/* SEARCH / INPUT PANEL */}
          <div className={`
            h-full flex flex-col lg:col-span-4 overflow-y-auto custom-scrollbar bg-lsec-dark lg:bg-transparent
            ${activeTab === 'search' ? 'block' : 'hidden lg:flex'}
          `}>
            <div className="p-4 lg:p-0 min-h-full">
              <InputConsole 
                geniusToken={geniusToken}
                onSaveToken={handleSaveToken}
                onSearch={handleSearch} 
                onFetchLyrics={handleSelectSong}
                onConfirmLyrics={handleConfirmAndAdapt}
                onCancel={handleCancel}
                state={state} 
              />
            </div>
          </div>

          {/* EDITOR / OUTPUT PANEL */}
          <div className={`
            h-full flex flex-col lg:col-span-8 overflow-y-auto custom-scrollbar bg-lsec-dark lg:bg-transparent
            ${activeTab === 'editor' ? 'block' : 'hidden lg:flex'}
          `}>
             <div className="p-4 lg:p-0 h-full">
                <OutputDisplay 
                  result={state.result} 
                  error={state.error} 
                  onUpdateSong={handleUpdateSong}
                />
             </div>
          </div>

        </div>
      </main>

      {/* --- BOTTOM NAVIGATION (MOBILE ONLY) --- */}
      <nav className="lg:hidden shrink-0 h-16 bg-lsec-panel border-t border-slate-800 flex items-stretch justify-around z-50 pb-safe">
        <button 
          onClick={() => setActiveTab('search')}
          className={`flex-1 flex flex-col items-center justify-center gap-1 transition-colors ${activeTab === 'search' ? 'text-lsec-accent' : 'text-slate-500 hover:text-slate-300'}`}
        >
          <Search size={20} strokeWidth={activeTab === 'search' ? 2.5 : 2} />
          <span className="text-[10px] font-medium">Buscar</span>
        </button>
        
        <div className="w-px bg-slate-800 my-4"></div>

        <button 
          onClick={() => setActiveTab('editor')}
          className={`flex-1 flex flex-col items-center justify-center gap-1 transition-colors ${activeTab === 'editor' ? 'text-lsec-accent' : 'text-slate-500 hover:text-slate-300'}`}
        >
          <div className="relative">
             <PenTool size={20} strokeWidth={activeTab === 'editor' ? 2.5 : 2} />
             {state.result && <span className="absolute -top-1 -right-1 w-2 h-2 bg-green-500 rounded-full"></span>}
          </div>
          <span className="text-[10px] font-medium">Editor</span>
        </button>
      </nav>

      {/* --- IOS / HELP MODAL --- */}
      {showInstallHelp && (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-sm w-full p-6 shadow-2xl relative">
             <button onClick={() => setShowInstallHelp(false)} className="absolute top-4 right-4 text-slate-500 hover:text-white">
               <X size={20} />
             </button>
             <div className="w-12 h-12 bg-slate-800 rounded-full flex items-center justify-center mb-4 text-lsec-accent">
               <Smartphone size={24} />
             </div>
             <h3 className="text-lg font-bold text-white mb-2">Instalar App</h3>
             <p className="text-slate-400 text-sm mb-4">
               Para instalar esta aplicación en tu dispositivo y usarla a pantalla completa:
             </p>
             <ol className="text-sm text-slate-300 space-y-3 list-decimal pl-4 mb-4">
               <li>Abre el <strong>Menú</strong> del navegador (los 3 puntos o botón compartir).</li>
               <li>Busca y selecciona la opción <strong className="text-white">"Agregar a la pantalla principal"</strong> o "Instalar aplicación".</li>
               <li>Confirma pulsando <strong>Agregar</strong>.</li>
             </ol>
             <button 
               onClick={() => setShowInstallHelp(false)}
               className="w-full py-3 bg-lsec-accent text-white font-bold rounded-xl"
             >
               Entendido
             </button>
          </div>
        </div>
      )}

    </div>
  );
};

export default App;