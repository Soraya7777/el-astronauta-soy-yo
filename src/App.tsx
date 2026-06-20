import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Radio, Send, Clock, Wifi, WifiOff,
  AlertCircle, CheckCircle, Loader2,
  BookOpen, Zap, Eye, EyeOff, Trash2, Star, Terminal,
  Play, Pause, SkipForward, Volume2, VolumeX, Edit2, Music, Check
} from 'lucide-react';
import {
  logSignal,
  getSignalsLocally,
  logReminderConsent,
  type Signal
} from './services/api';

// ─── Types & Constants ────────────────────────────────────────────────────────

type TxStatus = 'idle' | 'sending' | 'success' | 'error';

interface ConsoleLine {
  id: string;
  text: string;
  type: 'info' | 'success' | 'warn' | 'cmd';
  ts: number;
}

const EMOTION_OPTIONS = [
  'Vacío / Distancia de mí mismo',
  'Piloto automático',
  'No sé quién soy fuera de mis roles',
  'Urgencia sin objeto claro',
  'Soledad dentro de las relaciones',
  'Algo falta pero no sé qué',
  'Otro (escribir)'
];

const DAILY_PHRASES = [
  "El escritor no está inventando un personaje. Se está recordando a sí mismo.",
  "Algo en nosotros sigue despierto cuando nadie observa.",
  "La frontera entre quien narra y quien es narrado se adelgaza hasta desaparecer.",
  "No hay epílogo. No hay conclusión. Solo una certeza suave, casi invisible.",
  "¿Y si el universo que llevas años explorando no está ahí fuera?",
  "Escribía para entenderlo, sin saber que era yo quien estaba siendo escrito.",
  "Lo que queda no es una respuesta."
];

// Comenta este array para cambiar los MP3 por archivos locales en public/ o URLs externas reales
const TRACKS = [
  { id: 1, name: "Eco del Vacío", src: "https://docs.google.com/uc?export=download&id=1sQ-hHS0qMKKkgbAwQskIs47l9qw7n2OX" },
  { id: 2, name: "Deriva Estelar", src: "https://docs.google.com/uc?export=download&id=1DyFjU3pKi3Hyg5qvDc5FViNS9ZdtDQBu" },
  { id: 3, name: "Silencio de la Órbita", src: "" }
];

// ─── Hooks ────────────────────────────────────────────────────────────────────

function useMET(): string {
  const [met, setMet] = useState('000:00:00:00');
  const startRef = useRef<number>(Date.now());

  useEffect(() => {
    const base = localStorage.getItem('mission_start');
    let startVal = parseInt(base || '', 10);
    if (isNaN(startVal)) {
      startVal = Date.now();
      localStorage.setItem('mission_start', String(startVal));
    }
    startRef.current = startVal;

    const tick = () => {
      const diff = Math.floor((Date.now() - startRef.current) / 1000);
      const d = Math.floor(diff / 86400);
      const h = Math.floor((diff % 86400) / 3600);
      const m = Math.floor((diff % 3600) / 60);
      const s = diff % 60;
      setMet(
        `${String(d).padStart(3, '0')}:${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      );
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return met;
}

function useConsole() {
  const [lines, setLines] = useState<ConsoleLine[]>([]);
  const add = useCallback((text: string, type: ConsoleLine['type'] = 'info') => {
    setLines(prev => [
      ...prev,
      { id: Math.random().toString(36).slice(2), text, type, ts: Date.now() },
    ]);
  }, []);
  const clear = useCallback(() => setLines([]), []);
  return { lines, add, clear };
}

function useFontSize() {
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>(() => {
    return (localStorage.getItem('font_size_pref') as 'sm' | 'md' | 'lg') || 'md';
  });

  useEffect(() => {
    localStorage.setItem('font_size_pref', fontSize);
    const html = document.documentElement;
    if (fontSize === 'sm') {
      html.style.fontSize = '14px';
    } else if (fontSize === 'md') {
      html.style.fontSize = '16px';
    } else if (fontSize === 'lg') {
      html.style.fontSize = '18px';
    }
  }, [fontSize]);

  return [fontSize, setFontSize] as const;
}

function getDayOfYear(): number {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const diff = now.getTime() - start.getTime() + (start.getTimezoneOffset() - now.getTimezoneOffset()) * 60 * 1000;
  const oneDay = 1000 * 60 * 60 * 24;
  return Math.floor(diff / oneDay);
}

function formatTime(secs: number): string {
  if (isNaN(secs) || secs < 0) return '00:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StarField() {
  const stars = useRef(
    [...Array(80)].map(() => ({
      size: Math.random() > 0.85 ? 2 : 1,
      opacity: 0.15 + Math.random() * 0.5,
      delay: Math.random() * 6,
      top: Math.random() * 100,
      left: Math.random() * 100,
      gold: Math.random() > 0.7,
    }))
  );

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {stars.current.map((s, i) => (
        <div
          key={i}
          className="absolute rounded-full animate-blink-stellar"
          style={{
            width: s.size,
            height: s.size,
            top: `${s.top}%`,
            left: `${s.left}%`,
            backgroundColor: s.gold ? '#C5A880' : '#F5F0E8',
            opacity: s.opacity,
            animationDelay: `${s.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

function ScanlineOverlay({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <div
      className="fixed inset-0 pointer-events-none z-50"
      aria-hidden="true"
      style={{
        background:
          'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.15) 2px, rgba(0,0,0,0.15) 4px)',
      }}
    />
  );
}

function StatusBadge({ ok }: { ok: boolean }) {
  return (
    <div
      className={`flex items-center gap-1.5 text-xs font-mono px-2 py-1 rounded border ${
        ok
          ? 'border-emerald-800 text-emerald-400 bg-emerald-950/20'
          : 'border-void-border text-void-dim bg-void-panel/40'
      }`}
    >
      {ok ? <Wifi size={11} /> : <WifiOff size={11} />}
      <span>{ok ? 'N8N ENLAZADO' : 'MODO LOCAL'}</span>
    </div>
  );
}

function FontSizeControl({ fontSize, setFontSize }: { fontSize: 'sm' | 'md' | 'lg', setFontSize: (size: 'sm' | 'md' | 'lg') => void }) {
  return (
    <div className="flex items-center gap-1 bg-void-panel border border-void-border rounded-lg p-0.5 font-mono text-xs text-bone">
      <button
        onClick={() => setFontSize('sm')}
        className={`px-2 py-1 rounded transition-colors duration-200 ${fontSize === 'sm' ? 'bg-stardust text-void-black font-semibold' : 'hover:text-stardust'}`}
        title="Letra Pequeña"
      >
        A-
      </button>
      <button
        onClick={() => setFontSize('md')}
        className={`px-2 py-1 rounded transition-colors duration-200 ${fontSize === 'md' ? 'bg-stardust text-void-black font-semibold' : 'hover:text-stardust'}`}
        title="Letra Mediana"
      >
        A
      </button>
      <button
        onClick={() => setFontSize('lg')}
        className={`px-2 py-1 rounded transition-colors duration-200 ${fontSize === 'lg' ? 'bg-stardust text-void-black font-semibold' : 'hover:text-stardust'}`}
        title="Letra Grande"
      >
        A+
      </button>
    </div>
  );
}

function ConsoleWidget({ lines }: { lines: ConsoleLine[] }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [lines]);

  const colors: Record<ConsoleLine['type'], string> = {
    info: 'text-blue-300',
    success: 'text-emerald-400',
    warn: 'text-amber-400',
    cmd: 'text-stardust',
  };

  return (
    <div
      ref={ref}
      className="bg-black/40 border border-void-border rounded-lg p-3 font-mono text-xs h-32 overflow-y-auto space-y-0.5 scrollbar-thin"
    >
      {lines.length === 0 ? (
        <p className="text-void-dim">{'> CONSOLA LISTA. ESPERANDO INSTRUCCIONES...'}</p>
      ) : (
        lines.map(l => (
          <p key={l.id} className={`${colors[l.type]} leading-relaxed`}>
            {l.text}
          </p>
        ))
      )}
      <p className="text-void-dim animate-blink-stellar">▮</p>
    </div>
  );
}

function SignalCard({ signal }: { signal: Signal }) {
  const date = new Date(signal.timestamp);
  const timeStr = date.toLocaleString('es-ES', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <article className="border border-void-border bg-void-panel/20 rounded-xl p-4 hover:border-stardust/40 transition-colors duration-300 group">
      <div className="flex items-start justify-between gap-3 mb-2">
        <span className="text-stardust text-sm font-semibold tracking-wide group-hover:text-amber-300 transition-colors">
          {signal.emotion}
        </span>
        <time className="text-void-dim font-mono text-xs shrink-0 mt-0.5">{timeStr}</time>
      </div>
      <p className="text-bone/70 text-sm leading-relaxed mb-2">
        <span className="text-void-dim font-mono text-xs mr-1">TRIG:</span>
        {signal.trigger}
      </p>
      <p className="text-bone/95 text-sm leading-relaxed italic border-l-2 border-stardust/40 pl-3 font-serif">
        {signal.translation}
      </p>
    </article>
  );
}

function GreetingBanner({ name, onNameChange }: { name: string; onNameChange: (name: string) => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const [tempName, setTempName] = useState(name);

  const handleSave = () => {
    const trimmed = tempName.trim();
    if (trimmed) {
      onNameChange(trimmed);
    }
    setIsEditing(false);
  };

  return (
    <div className="mb-6">
      {isEditing ? (
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={tempName}
            onChange={e => setTempName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSave()}
            onBlur={handleSave}
            maxLength={25}
            className="bg-void-black border border-void-border-subtle text-bone rounded px-2 py-1 font-sans text-lg focus:outline-none focus:border-stardust"
            autoFocus
          />
          <button
            onClick={handleSave}
            className="flex items-center justify-center p-1.5 border border-void-border rounded bg-void-panel hover:text-stardust transition-colors"
          >
            <Check size={16} />
          </button>
        </div>
      ) : (
        <h1 className="text-xl font-sans tracking-wide text-bone flex flex-wrap items-center gap-x-2 gap-y-1 group">
          <span>
            <span
              onClick={() => { setTempName(name); setIsEditing(true); }}
              className="underline decoration-stardust/40 hover:decoration-stardust cursor-pointer decoration-wavy transition-all"
            >
              {name}
            </span>
            . Órbita estable. ¿Qué señal registras hoy?
          </span>
          <button
            onClick={() => { setTempName(name); setIsEditing(true); }}
            className="opacity-0 group-hover:opacity-100 text-void-dim hover:text-stardust transition-opacity p-1"
            title="Editar nombre"
          >
            <Edit2 size={13} />
          </button>
        </h1>
      )}
    </div>
  );
}

function ReturnReminder({ onChoose }: { onChoose: (consent: boolean) => void }) {
  return (
    <div className="border border-stardust/30 bg-void-panel/60 rounded-xl p-5 animate-fade-slow space-y-4">
      <div className="flex items-start gap-3">
        <Clock size={16} className="text-stardust mt-0.5 shrink-0" />
        <div>
          <h4 className="text-xs font-mono text-stardust uppercase tracking-wider mb-1">PROTOCOLO DE RETORNO</h4>
          <p className="text-sm text-bone font-serif italic">
            ¿Quieres que te recordemos volver mañana?
          </p>
        </div>
      </div>
      <div className="flex gap-3">
        <button
          onClick={() => onChoose(true)}
          className="flex-1 font-mono text-xs border border-stardust bg-stardust text-void-black py-2.5 rounded-lg hover:bg-amber-300 transition-colors font-semibold uppercase tracking-wider"
        >
          SÍ
        </button>
        <button
          onClick={() => onChoose(false)}
          className="flex-1 font-mono text-xs border border-void-border text-void-dim bg-void-black/40 py-2.5 rounded-lg hover:text-bone hover:border-bone transition-colors font-semibold uppercase tracking-wider"
        >
          NO
        </button>
      </div>
    </div>
  );
}

function MusicPlayer() {
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(() => {
    const val = localStorage.getItem('music_volume');
    return val ? parseFloat(val) : 0.5;
  });

  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Play/pause and track load logic
  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    const audio = audioRef.current;
    
    // Set source
    const track = TRACKS[currentTrackIndex];
    if (track.src) {
      audio.src = track.src;
      audio.load();
      if (isPlaying) {
        audio.play().catch(err => {
          console.warn("Autoplay block or playback interrupted:", err);
          setIsPlaying(false);
        });
      }
    } else {
      audio.src = "";
      setCurrentTime(0);
      setDuration(0);
    }
  }, [currentTrackIndex]);

  // Handle Play / Pause change
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    
    if (isPlaying) {
      if (audio.src) {
        audio.play().catch(err => {
          console.warn("Playback failed:", err);
          setIsPlaying(false);
        });
      } else {
        console.info("Empty audio src, simulating play for demo.");
      }
    } else {
      audio.pause();
    }
  }, [isPlaying]);

  // Handle Volume change
  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.volume = volume;
    }
    localStorage.setItem('music_volume', String(volume));
  }, [volume]);

  // Audio events
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => {
      if (audio.src) {
        setCurrentTime(audio.currentTime);
      }
    };
    
    const handleLoadedMetadata = () => {
      if (audio.src) {
        setDuration(audio.duration || 0);
      }
    };

    const handleEnded = () => {
      // Loop playlist: Skip to next track
      setCurrentTrackIndex(prev => (prev + 1) % TRACKS.length);
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [currentTrackIndex]);

  // Simulated progress timer if src is empty (for offline demo)
  useEffect(() => {
    let timer: any;
    if (isPlaying && !TRACKS[currentTrackIndex].src) {
      setDuration(180); // mock duration 3 mins
      timer = setInterval(() => {
        setCurrentTime(prev => {
          if (prev >= 180) {
            // Loop: skip to next
            setCurrentTrackIndex(curr => (curr + 1) % TRACKS.length);
            return 0;
          }
          return prev + 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlaying, currentTrackIndex]);

  const handleNext = () => {
    setCurrentTrackIndex(prev => (prev + 1) % TRACKS.length);
    setCurrentTime(0);
  };

  const handleProgressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setCurrentTime(val);
    if (audioRef.current && audioRef.current.src) {
      audioRef.current.currentTime = val;
    }
  };

  const currentTrack = TRACKS[currentTrackIndex];
  const isMocked = !currentTrack.src;

  return (
    <div className="bg-void-panel border border-void-border rounded-xl p-5 w-full max-w-sm mx-auto space-y-4 shadow-lg text-left">
      {/* Track Info */}
      <div className="flex items-center gap-3">
        <div className={`p-2.5 bg-stardust/10 text-stardust rounded-lg ${isPlaying ? 'animate-pulse' : ''}`}>
          <Music size={16} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-mono text-[9px] text-void-dim uppercase tracking-widest">CÁMARA DE AUDIO</p>
          <h4 className="text-sm font-semibold text-bone truncate">{currentTrack.name}</h4>
          {isMocked && (
            <p className="text-[10px] text-stardust/80 font-mono italic">
              [Modo simulador - MP3 no cargado]
            </p>
          )}
        </div>
      </div>

      {/* Progress slider */}
      <div className="space-y-1">
        <input
          type="range"
          min={0}
          max={duration || 100}
          value={currentTime}
          onChange={handleProgressChange}
          className="w-full cursor-pointer"
        />
        <div className="flex justify-between font-mono text-[10px] text-void-dim">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration || 180)}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between gap-4 pt-1">
        {/* Play/Pause & Skip */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsPlaying(prev => !prev)}
            className="p-3 bg-stardust text-void-black rounded-full hover:bg-amber-300 transition-colors focus:outline-none"
            title={isPlaying ? "Pausar" : "Reproducir"}
          >
            {isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
          </button>
          <button
            onClick={handleNext}
            className="p-2 border border-void-border text-bone hover:border-stardust/50 hover:text-stardust rounded-full transition-colors focus:outline-none"
            title="Siguiente pista"
          >
            <SkipForward size={14} />
          </button>
        </div>

        {/* Volume */}
        <div className="flex items-center gap-2 max-w-[110px] flex-1">
          <button
            onClick={() => setVolume(v => v === 0 ? 0.5 : 0)}
            className="text-void-dim hover:text-bone transition-colors"
            title="Silenciar"
          >
            {volume === 0 ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={e => setVolume(parseFloat(e.target.value))}
            className="w-full cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
}

function CameraView() {
  const [phraseVisible, setPhraseVisible] = useState(false);
  const [playerVisible, setPlayerVisible] = useState(false);

  useEffect(() => {
    setPhraseVisible(false);
    setPlayerVisible(false);

    const t1 = setTimeout(() => setPhraseVisible(true), 150);
    const t2 = setTimeout(() => setPlayerVisible(true), 8000);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const phraseToday = DAILY_PHRASES[getDayOfYear() % DAILY_PHRASES.length];

  return (
    <div className="flex-1 flex flex-col justify-center items-center py-16 px-4 bg-black/60 rounded-3xl border border-void-border/40 shadow-2xl relative overflow-hidden min-h-[60vh]">
      {/* Decorative center halo */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-stardust/5 rounded-full filter blur-3xl pointer-events-none" />

      <div 
        className={`text-center max-w-2xl px-6 z-10 transition-all duration-2000 ${
          phraseVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
        }`}
      >
        <p className="font-serif text-2xl sm:text-3xl text-bone leading-relaxed italic select-none">
          "{phraseToday}"
        </p>
      </div>

      <div 
        className={`w-full mt-14 z-10 transition-all duration-1500 ${
          playerVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8 pointer-events-none'
        }`}
      >
        <MusicPlayer />
      </div>
    </div>
  );
}

// ─── Dashboard Component ──────────────────────────────────────────────────────

function Dashboard() {
  const met = useMET();
  const [fontSize, setFontSize] = useFontSize();
  const { lines: consoleLines, add: addConsole, clear: clearConsole } = useConsole();

  const [activeTab, setActiveTab] = useState<'bitacora' | 'camara'>('bitacora');
  const [signals, setSignals] = useState<Signal[]>([]);
  
  // Form states
  const [selectedEmotion, setSelectedEmotion] = useState(EMOTION_OPTIONS[0]);
  const [customEmotion, setCustomEmotion] = useState('');
  const [trigger, setTrigger] = useState('');
  const [translation, setTranslation] = useState('');
  
  const [txStatus, setTxStatus] = useState<TxStatus>('idle');
  const [showScanlines, setShowScanlines] = useState(false);
  const [filterEmotion, setFilterEmotion] = useState('Todas');
  
  // Return reminder prompt state
  const [showReminderPrompt, setShowReminderPrompt] = useState(false);

  // User details
  const [name, setName] = useState(() => localStorage.getItem('astronaut_name') || 'Astronauta');

  const n8nOk = !!(
    import.meta.env.VITE_N8N_REGISTER_WEBHOOK_URL &&
    import.meta.env.VITE_N8N_LOG_SIGNAL_WEBHOOK_URL
  );

  useEffect(() => {
    const data = getSignalsLocally();
    setSignals(Array.isArray(data) ? data : []);
  }, []);

  const handleNameChange = (newName: string) => {
    setName(newName);
    localStorage.setItem('astronaut_name', newName);
    addConsole(`> IDENTIFICACIÓN DE ASTRONAUTA REGISTRADA: "${newName}"`, 'info');
  };

  const filteredSignals =
    Array.isArray(signals)
      ? (filterEmotion === 'Todas'
        ? signals
        : signals.filter(s => s && s.emotion === filterEmotion))
      : [];

  const handleTransmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const finalEmotion = selectedEmotion === 'Otro (escribir)' ? customEmotion.trim() : selectedEmotion;

    if (!finalEmotion || !trigger.trim() || !translation.trim()) {
      addConsole('> ERROR: CAMPOS INCOMPLETOS. ABORTANDO TRANSMISIÓN.', 'warn');
      return;
    }

    setTxStatus('sending');
    clearConsole();
    addConsole('> INICIANDO PROTOCOLO DE TRANSMISIÓN UPLINK...', 'cmd');
    addConsole(`> SEÑAL REGISTRADA: "${finalEmotion}"`, 'info');
    addConsole('> EMPAQUETANDO SEÑAL EMOCIONAL...', 'info');
    addConsole(`> HORA ESTÁNDAR DE MISIÓN: ${met}`, 'info');

    await new Promise(r => setTimeout(r, 600));
    addConsole('> COMPRIMIENDO DATOS TELEMETRICOS...', 'info');
    await new Promise(r => setTimeout(r, 400));
    addConsole(`> TRANSMITIENDO A TRAVÉS DE LA RED DE OBSERVACIÓN...`, 'cmd');

    const email = `${name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'astronauta'}@bitacora.app`;
    const result = await logSignal(email, finalEmotion, trigger.trim(), translation.trim());

    if (result.success) {
      addConsole('> ✓ TRANSMISIÓN COMPLETADA CON ÉXITO.', 'success');
      addConsole(`> CONFIRMACIÓN: ${result.message}`, 'success');
      setTxStatus('success');
      setTrigger('');
      setTranslation('');
      setCustomEmotion('');
      setSignals(getSignalsLocally());
      
      // Mostrar panel de recordatorio
      setShowReminderPrompt(true);
    } else {
      addConsole('> ✗ TRANSMISIÓN FALLIDA. VERIFICAR ENLACE.', 'warn');
      setTxStatus('error');
      setTimeout(() => setTxStatus('idle'), 3000);
    }
  };

  const handleReminderResponse = async (consent: boolean) => {
    addConsole(`> REGISTRANDO PREFERENCIA DE RETORNO: ${consent ? 'SÍ (Recordar)' : 'NO'}...`, 'cmd');
    const email = `${name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'astronauta'}@bitacora.app`;
    const result = await logReminderConsent(email, consent);
    addConsole(`> ${result.message}`, consent ? 'success' : 'info');
    
    // Ocultar recordatorio y volver al estado inicial del botón
    setShowReminderPrompt(false);
    setTxStatus('idle');
  };

  const handleClearLog = () => {
    if (window.confirm('¿Borrar todo el historial de señales locales?')) {
      localStorage.removeItem('signals_log');
      localStorage.removeItem('mission_start');
      setSignals(getSignalsLocally());
      addConsole('> HISTORIAL LOCAL PURGADO. REINICIANDO MET.', 'warn');
    }
  };

  return (
    <div className="min-h-screen flex flex-col relative bg-void-black text-bone">
      <StarField />
      <ScanlineOverlay visible={showScanlines} />

      {/* ── Header ── */}
      <header className="sticky top-0 z-40 border-b border-void-border bg-void-black/85 backdrop-blur-md px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          {/* Logo + MET + Tabs */}
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2 select-none">
              <Radio size={18} className="text-stardust animate-pulse" />
              <span className="font-mono text-xs text-bone tracking-wider font-semibold uppercase hidden md:block">
                Bitácora Interior
              </span>
            </div>
            
            <div className="hidden lg:flex items-center gap-1.5 bg-void-panel/60 border border-void-border rounded px-2.5 py-1">
              <Clock size={11} className="text-stardust" />
              <span className="font-mono text-[10px] text-stardust tracking-widest">MET {met}</span>
            </div>

            {/* Navigation Tabs */}
            <nav className="flex gap-4">
              <button
                onClick={() => { setActiveTab('bitacora'); setShowReminderPrompt(false); }}
                className={`py-1 text-xs font-mono tracking-widest uppercase transition-colors relative focus:outline-none ${
                  activeTab === 'bitacora' ? 'text-stardust font-semibold' : 'text-void-dim hover:text-bone'
                }`}
              >
                Bitácora
                {activeTab === 'bitacora' && <div className="absolute bottom-[-13px] left-0 right-0 h-0.5 bg-stardust" />}
              </button>
              <button
                onClick={() => { setActiveTab('camara'); setShowReminderPrompt(false); }}
                className={`py-1 text-xs font-mono tracking-widest uppercase transition-colors relative focus:outline-none ${
                  activeTab === 'camara' ? 'text-stardust font-semibold' : 'text-void-dim hover:text-bone'
                }`}
              >
                Cámara de Aislamiento
                {activeTab === 'camara' && <div className="absolute bottom-[-13px] left-0 right-0 h-0.5 bg-stardust" />}
              </button>
            </nav>
          </div>

          {/* Sizing & Status */}
          <div className="flex items-center gap-3">
            <FontSizeControl fontSize={fontSize} setFontSize={setFontSize} />
            <StatusBadge ok={n8nOk} />
          </div>
        </div>
      </header>

      {/* Mobile Met Tracker */}
      <div className="lg:hidden bg-void-panel/40 border-b border-void-border/50 px-4 py-2 flex items-center justify-center gap-2 select-none">
        <Clock size={11} className="text-stardust" />
        <span className="font-mono text-xs text-stardust tracking-widest">MISSION ELAPSED TIME: {met}</span>
      </div>

      {/* ── Main content area ── */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8">
        {activeTab === 'bitacora' ? (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
            {/* Left Column: Log inputs & Console */}
            <section className="lg:col-span-3 space-y-6">
              
              {/* Main Greeting Banner */}
              <GreetingBanner name={name} onNameChange={handleNameChange} />

              {/* Form card */}
              <div className="border border-void-border bg-void-panel/30 rounded-2xl p-6 backdrop-blur-sm shadow-xl space-y-5">
                <div className="flex items-center gap-2 mb-1">
                  <Zap size={14} className="text-stardust animate-pulse" />
                  <h2 className="text-bone font-mono text-xs tracking-widest uppercase">
                    Nueva Transmisión de Señal
                  </h2>
                </div>

                {showReminderPrompt ? (
                  <ReturnReminder onChoose={handleReminderResponse} />
                ) : (
                  <form id="form-signal" onSubmit={handleTransmit} className="space-y-4">
                    {/* Predefined select list */}
                    <div>
                      <label
                        htmlFor="select-emotion"
                        className="block text-[10px] font-mono text-void-dim mb-2 uppercase tracking-widest"
                      >
                        Tipo de Señal
                      </label>
                      <div className="relative">
                        <select
                          id="select-emotion"
                          value={selectedEmotion}
                          onChange={e => setSelectedEmotion(e.target.value)}
                          className="w-full bg-void-black border border-void-border-subtle text-bone rounded-lg px-4 py-3 text-sm font-sans focus:outline-none focus:border-stardust/60 focus:ring-1 focus:ring-stardust/20 transition-colors cursor-pointer"
                        >
                          {EMOTION_OPTIONS.map(opt => (
                            <option key={opt} value={opt} className="bg-void-panel">
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Conditional custom field input */}
                    {selectedEmotion === 'Otro (escribir)' && (
                      <div className="animate-fade-slow">
                        <label
                          htmlFor="input-custom-emotion"
                          className="block text-[10px] font-mono text-stardust mb-2 uppercase tracking-widest"
                        >
                          Escribe el Tipo de Señal
                        </label>
                        <input
                          id="input-custom-emotion"
                          type="text"
                          value={customEmotion}
                          onChange={e => setCustomEmotion(e.target.value)}
                          placeholder="Ej. Melancolía estelar"
                          required
                          className="w-full bg-void-black border border-void-border-subtle text-bone placeholder-void-dim rounded-lg px-4 py-3 text-sm font-sans focus:outline-none focus:border-stardust/60 focus:ring-1 focus:ring-stardust/20 transition-colors"
                          disabled={txStatus === 'sending'}
                        />
                      </div>
                    )}

                    {/* Trigger Input */}
                    <div>
                      <label
                        htmlFor="input-trigger"
                        className="block text-[10px] font-mono text-void-dim mb-2 uppercase tracking-widest"
                      >
                        Desencadenante / Trigger
                      </label>
                      <textarea
                        id="input-trigger"
                        value={trigger}
                        onChange={e => setTrigger(e.target.value)}
                        rows={3}
                        placeholder="¿Qué situación, pensamiento o estímulo generó esta señal?"
                        className="w-full bg-void-black border border-void-border-subtle text-bone placeholder-void-dim/50 rounded-lg px-4 py-3 text-sm font-sans focus:outline-none focus:border-stardust/60 focus:ring-1 focus:ring-stardust/20 transition-colors resize-none scrollbar-thin"
                        disabled={txStatus === 'sending'}
                        required
                      />
                    </div>

                    {/* Translation Input (with updated question) */}
                    <div>
                      <label
                        htmlFor="input-translation"
                        className="block text-[10px] font-mono text-void-dim mb-2 uppercase tracking-widest"
                      >
                        Traducción Interior
                      </label>
                      <textarea
                        id="input-translation"
                        value={translation}
                        onChange={e => setTranslation(e.target.value)}
                        rows={3}
                        placeholder="Si el observador que llevas dentro pudiera ver esto desde la órbita, ¿qué vería que tú desde aquí abajo no estás viendo?"
                        className="w-full bg-void-black border border-void-border-subtle text-bone placeholder-void-dim/50 rounded-lg px-4 py-3 text-sm font-sans focus:outline-none focus:border-stardust/60 focus:ring-1 focus:ring-stardust/20 transition-colors resize-none scrollbar-thin"
                        disabled={txStatus === 'sending'}
                        required
                      />
                    </div>

                    {/* Submit Button */}
                    <button
                      id="btn-transmit"
                      type="submit"
                      disabled={txStatus === 'sending'}
                      className={`w-full flex items-center justify-center gap-2 rounded-lg px-4 py-3.5 font-mono text-xs font-semibold uppercase tracking-wider transition-all duration-300 ${
                        txStatus === 'success'
                          ? 'bg-emerald-900/40 text-emerald-300 border border-emerald-800'
                          : txStatus === 'error'
                          ? 'bg-red-950/45 text-red-300 border border-red-900'
                          : 'bg-stardust text-void-black hover:bg-amber-300 border border-transparent active:scale-95'
                      } disabled:opacity-60 disabled:cursor-not-allowed`}
                    >
                      {txStatus === 'sending' && (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          <span>ENVIANDO SEÑAL TELEMÉTRICA...</span>
                        </>
                      )}
                      {txStatus === 'success' && (
                        <>
                          <CheckCircle size={14} />
                          <span>SEÑAL REGISTRADA CON ÉXITO</span>
                        </>
                      )}
                      {txStatus === 'error' && (
                        <>
                          <AlertCircle size={14} />
                          <span>FALLO DE TRANSMISIÓN</span>
                        </>
                      )}
                      {txStatus === 'idle' && (
                        <>
                          <Send size={14} />
                          <span>Transmitir señal</span>
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>

              {/* Console logs */}
              <div className="border border-void-border bg-void-panel/30 rounded-2xl p-5 backdrop-blur-sm">
                <div className="flex items-center gap-2 mb-3">
                  <Terminal size={13} className="text-stardust" />
                  <h3 className="text-bone font-mono text-[10px] tracking-widest uppercase">
                    Consola de Transmisión
                  </h3>
                </div>
                <ConsoleWidget lines={consoleLines} />
              </div>

              {/* Moduladores */}
              <div className="border border-void-border bg-void-panel/30 rounded-2xl p-5 backdrop-blur-sm">
                <div className="flex items-center gap-2 mb-4">
                  <Star size={13} className="text-stardust animate-pulse" />
                  <h3 className="text-bone font-mono text-[10px] tracking-widest uppercase">
                    Moduladores de Interfaz
                  </h3>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    id="btn-scanlines"
                    onClick={() => setShowScanlines(v => !v)}
                    className="flex items-center gap-2 text-xs font-mono border border-void-border text-void-dim hover:text-bone hover:border-stardust/40 rounded-lg px-3 py-2 transition-colors duration-200"
                  >
                    {showScanlines ? <EyeOff size={13} /> : <Eye size={13} />}
                    {showScanlines ? 'DESACTIVAR FILTRO CRT' : 'MODO CRT / ESCÁNER'}
                  </button>
                  <button
                    id="btn-clear-log"
                    onClick={handleClearLog}
                    className="flex items-center gap-2 text-xs font-mono border border-red-950 text-red-500/70 hover:text-red-400 hover:border-red-900 rounded-lg px-3 py-2 transition-colors duration-200"
                  >
                    <Trash2 size={13} />
                    RESETEAR OBSERVACIONES
                  </button>
                </div>
              </div>
            </section>

            {/* Right Column: Bitácora de Observaciones */}
            <section className="lg:col-span-2 space-y-4">
              <div className="border border-void-border bg-void-panel/30 rounded-2xl p-5 backdrop-blur-sm shadow-xl">
                <div className="flex items-center gap-2 mb-4">
                  <BookOpen size={13} className="text-stardust" />
                  <h2 className="text-bone font-mono text-[10px] tracking-widest uppercase">
                    Bitácora de Observaciones
                  </h2>
                </div>

                {/* Filter list */}
                <div className="mb-4">
                  <label htmlFor="filter-emotion" className="sr-only">
                    Filtrar por emoción
                  </label>
                  <select
                    id="filter-emotion"
                    value={filterEmotion}
                    onChange={e => setFilterEmotion(e.target.value)}
                    className="w-full bg-void-black border border-void-border-subtle text-bone/70 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:border-stardust/60 transition-colors appearance-none cursor-pointer"
                  >
                    <option value="Todas">— MOSTRAR TODAS LAS SEÑALES —</option>
                    {EMOTION_OPTIONS.map(opt => (
                      <option key={opt} value={opt} className="bg-void-panel">
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Signals logs */}
                <div className="space-y-3 max-h-[calc(100vh-270px)] overflow-y-auto pr-1 scrollbar-thin">
                  {filteredSignals.length === 0 ? (
                    <div className="text-center py-12">
                      <Radio
                        size={20}
                        className="text-void-dim mx-auto mb-2 animate-pulse"
                      />
                      <p className="text-void-dim text-[11px] font-mono tracking-widest">
                        SIN SEÑALES REGISTRADAS
                      </p>
                      <p className="text-void-dim/60 text-xs mt-1 font-serif italic">
                        Transmite tu primera señal emocional en el panel izquierdo.
                      </p>
                    </div>
                  ) : (
                    filteredSignals.map(signal => (
                      <SignalCard key={signal.id} signal={signal} />
                    ))
                  )}
                </div>

                {/* Counter */}
                <div className="mt-4 pt-3 border-t border-void-border/50">
                  <p className="text-void-dim text-[10px] font-mono tracking-widest text-center">
                    {filteredSignals.length} SEÑAL
                    {filteredSignals.length !== 1 ? 'ES' : ''} EN BITÁCORA
                  </p>
                </div>
              </div>
            </section>
          </div>
        ) : (
          <CameraView />
        )}
      </main>

      {/* ── Footer ── */}
      <footer className="border-t border-void-border py-4 px-4 text-center mt-auto bg-void-black/40">
        <p className="text-void-dim text-[10px] font-mono tracking-widest select-none">
          BITÁCORA INTERIOR · EL ASTRONAUTA SOY YO · MET {met}
        </p>
      </footer>
    </div>
  );
}

export default function App() {
  return <Dashboard />;
}
