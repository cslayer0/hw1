import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Play,
  Pause,
  Plus,
  Check,
  Coffee,
  Footprints,
  Moon,
  Sun,
  Cloud,
  Heart,
  Sliders,
  ListChecks,
  Timer,
  Compass,
  Volume2,
  VolumeX,
  CloudRain,
  Wind,
  ChevronRight,
  RotateCcw,
  FastForward,
  Clock,
  Calendar,
  BatteryCharging,
  Wifi,
  Signal,
  Info,
  X,
  CircleHelp,
  Trash2,
  Undo2
} from 'lucide-react';
import {
  EFFORTS,
  OUTCOMES,
  TEST_MAE,
  TRAINED_ON,
  TYPICAL_DAY,
  brainMatch,
  checkinsToCsv,
  explainSession,
  explainClarity,
  outcomeValue,
  personalClarity,
  personalFit,
  personalMatch,
  predictClarity,
  predictSession
} from './src/model';

// ==========================================
// INITIAL MIND-FRIENDLY TASK QUEUE
// ==========================================
const INITIAL_TASKS = [
  {
    id: 't1',
    title: 'Derive Convergence Proof for CS-402',
    effortType: 'Deep Flow',
    emoji: '🔮',
    durationMins: 45,
    completed: false
  },
  {
    id: 't2',
    title: 'Debug Gradient Boosting Feature Pipeline',
    effortType: 'Deep Flow',
    emoji: '🧩',
    durationMins: 50,
    completed: false
  },
  {
    id: 't3',
    title: 'Sketch App Wireframes & User Journey',
    effortType: 'Steady Rhythm',
    emoji: '🌿',
    durationMins: 35,
    completed: false
  },
  {
    id: 't4',
    title: 'Summarize 3 Psychology Research Papers',
    effortType: 'Steady Rhythm',
    emoji: '📖',
    durationMins: 30,
    completed: false
  },
  {
    id: 't5',
    title: 'Reply to Lab Group & Confirm Meeting',
    effortType: 'Light & Cozy',
    emoji: '🍵',
    durationMins: 15,
    completed: false
  },
  {
    id: 't6',
    title: 'Tidy Dataset Labels & Export CSVs',
    effortType: 'Light & Cozy',
    emoji: '🧺',
    durationMins: 20,
    completed: false
  },
  {
    id: 't7',
    title: 'Organize Notion Reading List & Tags',
    effortType: 'Light & Cozy',
    emoji: '✨',
    durationMins: 15,
    completed: false
  }
];

// Words the Auto-Tagger looks for (start of a word, lower case, no accents)
const DEEP_WORDS = [
  'proof', 'prove', 'debug', 'code', 'coding', 'python', 'java', 'algorithm', 'calculus', 'model',
  'math', 'exam', 'solve', 'exercise', 'homework', 'statistic',
  'αποδειξ', 'κωδικ', 'αλγοριθμ', 'μαθηματικ', 'ασκησ', 'εξετασ', 'προγραμματ'
];
const LIGHT_WORDS = [
  'email', 'e-mail', 'mail', 'reply', 'tidy', 'clean', 'organi', 'schedule', 'receipt', 'call',
  'buy', 'print', 'απαντησ', 'καθαρ', 'τακτοποι', 'οργανωσ', 'αγορ', 'τηλεφων', 'εκτυπωσ'
];

// Friendly Time-of-Day Presets
const TIME_PRESETS = [
  {
    id: 'morning',
    label: 'Morning Peak',
    timeLabel: '9:30 AM',
    hour: 9.5,
    icon: '☀️'
  },
  {
    id: 'midday',
    label: 'Midday Dip',
    timeLabel: '2:30 PM',
    hour: 14.5,
    icon: '☁️'
  },
  {
    id: 'evening',
    label: 'Evening Flow',
    timeLabel: '6:00 PM',
    hour: 18.0,
    icon: '🌿'
  },
  {
    id: 'winddown',
    label: 'Wind Down',
    timeLabel: '9:30 PM',
    hour: 21.5,
    icon: '🌙'
  }
];

// Effort Tag Visual Styling (Psychology & Wellness Palette)
const EFFORT_STYLES = {
  'Deep Flow': {
    badgeBg: '#F1EEFC',
    badgeText: '#6956C6',
    border: '#DCD4F7',
    accent: '#8474D4',
    desc: 'High clarity & analytical depth'
  },
  'Steady Rhythm': {
    badgeBg: '#EBF5F0',
    badgeText: '#497D63',
    border: '#CBE5D8',
    accent: '#689F84',
    desc: 'Creative synthesis & associative flow'
  },
  'Light & Cozy': {
    badgeBg: '#FDF0EC',
    badgeText: '#C8684D',
    border: '#F7D6CC',
    accent: '#E68A70',
    desc: 'Low-friction, gentle brain load'
  }
};

// V2: default settings per effort type. Used by the Auto-Tagger, and when the
// user overrides the Auto-Tagger's guess (feedback: "let me change a suggestion").
// V3: only the emoji and a typical length. How much clarity a task needs and its best
// time window are no longer typed in by hand: the trained models work them out.
const EFFORT_DEFAULTS = {
  'Deep Flow': { emoji: '🔮', durationMins: 45 },
  'Steady Rhythm': { emoji: '🌿', durationMins: 30 },
  'Light & Cozy': { emoji: '🍵', durationMins: 15 }
};

// V2: chronotype, asked in the welcome tour and editable in Tune
// (feedback: "ask a few questions about me for more personal suggestions").
// It is one of the inputs of the trained clarity model.
const CHRONOTYPES = [
  { id: 'early', label: 'Early bird', icon: '🌅' },
  { id: 'middle', label: 'In between', icon: '🌤️' },
  { id: 'owl', label: 'Night owl', icon: '🦉' }
];

const SLEEP_MIN = 3.0; // V1 stopped at 5.0h (feedback: "let me enter less than 5 hours")
const SLEEP_MAX = 9.5;
const TOUR_KEY = 'chronoload.v2.tourSeen';
const CHRONO_KEY = 'chronoload.v2.chronotype';
// V3: everything below survives a page refresh. It stays in this browser only.
const TASKS_KEY = 'chronoload.v3.tasks';
const DAY_KEY = 'chronoload.v3.day';
const CLARITY_LOG_KEY = 'chronoload.v3.clarityCheckins';
const SESSION_LOG_KEY = 'chronoload.v3.sessionCheckins';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Local calendar day, e.g. "2026-12-24"
const today = () => new Date().toLocaleDateString('en-CA');

function load(key, fallback) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    return saved ?? fallback;
  } catch {
    return fallback; // private mode or damaged data: start fresh
  }
}

// useState that is also saved in the browser
function useSaved(key, init) {
  const [value, setValue] = useState(init);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* private mode: keep it for this visit only */
    }
  }, [key, value]);
  return [value, setValue];
}

// "Done today" only holds today's tasks
const loadTasks = () => {
  const saved = load(TASKS_KEY, INITIAL_TASKS);
  if (!Array.isArray(saved)) return INITIAL_TASKS;
  return saved.filter((t) => !t.completed || t.completedOn === today());
};

const loadList = (key) => {
  const saved = load(key, []);
  return Array.isArray(saved) ? saved : [];
};

// Sleep, schedule and boosts describe one day, so a new day starts from the defaults
const loadDay = () => {
  const saved = load(DAY_KEY, null);
  return saved && saved.date === today() ? { ...TYPICAL_DAY, ...saved } : { ...TYPICAL_DAY };
};

const formatWindow = ([start, end]: number[]) =>
  `${formatFriendlyTime(start)} – ${formatFriendlyTime(end)}`;

// V3: the 2 hours of today's predicted wave in which the recommender scores a task highest
const WINDOW_STEPS = 4; // half hours
function bestWindow(wave, effortType, durationMins, personal) {
  const score = wave.map((p) => brainMatch(p.clarity, effortType, durationMins, personal));
  let best = 0;
  let bestSum = -1;
  for (let i = 0; i + WINDOW_STEPS < wave.length; i++) {
    let sum = 0;
    for (let j = i; j <= i + WINDOW_STEPS; j++) sum += score[j];
    if (sum > bestSum + 1e-9) {
      bestSum = sum;
      best = i;
    }
  }
  return [wave[best].hour, wave[best + WINDOW_STEPS].hour];
}

// Slider colours (see .cl-range in index.css)
const rangeStyle = (accent, percent) =>
  ({ '--accent': accent, '--fill': `${percent}%` }) as React.CSSProperties;

const HOURS = Array.from({ length: 35 }, (_, i) => 6 + i * 0.5); // 6:00 to 23:00

// =========================================================
// ENERGY WAVE CHART (shared by Rhythm and, new in V2, Tune)
// =========================================================
const WAVE = { w: 320, h: 115, padX: 12, padTop: 18, padBot: 22 };
const WAVE_PLOT_W = WAVE.w - WAVE.padX * 2;
const WAVE_PLOT_H = WAVE.h - WAVE.padTop - WAVE.padBot;
const hourToX = (h) => WAVE.padX + ((h - 6.0) / 17.0) * WAVE_PLOT_W;
const clarityToY = (c) => WAVE.padTop + ((100 - c) / 100) * WAVE_PLOT_H;

function wavePaths(data) {
  const pts = data.map((d) => ({ x: hourToX(d.hour), y: clarityToY(d.clarity) }));
  const line = buildSmoothSvgPath(pts);
  if (!pts.length) return { line, area: '' };
  const bottomY = WAVE.padTop + WAVE_PLOT_H;
  const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${bottomY} L ${pts[0].x.toFixed(
    1
  )} ${bottomY} Z`;
  return { line, area };
}

function EnergyWaveSvg({
  id,
  data,
  baseline = null,
  accent,
  softBg,
  markerHour,
  markerClarity,
  className = 'w-full h-28'
}) {
  const { line, area } = useMemo(() => wavePaths(data), [data]);
  const baseLine = useMemo(() => (baseline ? wavePaths(baseline).line : ''), [baseline]);
  const markerX = hourToX(markerHour);
  const markerY = clarityToY(markerClarity);

  return (
    <svg viewBox={`0 0 ${WAVE.w} ${WAVE.h}`} className={`${className} overflow-visible`}>
      <defs>
        <linearGradient id={`waveGrad-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.35" />
          <stop offset="100%" stopColor={accent} stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* Subtle guide lines */}
      {[35, 70].map((lvl) => (
        <line
          key={lvl}
          x1={WAVE.padX}
          y1={clarityToY(lvl)}
          x2={WAVE.w - WAVE.padX}
          y2={clarityToY(lvl)}
          stroke="#E7DFD2"
          strokeDasharray="4 4"
          strokeWidth="1"
        />
      ))}

      {/* Soft gradient fill under wave */}
      <path d={area} fill={`url(#waveGrad-${id})`} />

      {/* Dashed "typical day" comparison line */}
      {baseLine && (
        <path
          d={baseLine}
          fill="none"
          stroke="#B9AFA3"
          strokeWidth="1.8"
          strokeDasharray="5 4"
          strokeLinecap="round"
        />
      )}

      {/* Smooth cognitive wave line */}
      <path d={line} fill="none" stroke={accent} strokeWidth="3.2" strokeLinecap="round" />

      {/* Vertical scrubber indicator line */}
      <line
        x1={markerX}
        y1={WAVE.padTop - 4}
        x2={markerX}
        y2={WAVE.h - WAVE.padBot}
        stroke={accent}
        strokeWidth="1.5"
        strokeDasharray="3 3"
      />

      {/* Glowing thumb orb on the curve */}
      <circle cx={markerX} cy={markerY} r="9" fill={softBg} />
      <circle cx={markerX} cy={markerY} r="5.5" fill={accent} stroke="#FFFFFF" strokeWidth="2" />

      {/* Time labels along bottom */}
      {[
        { h: 7, lbl: '7am' },
        { h: 11, lbl: '11am' },
        { h: 15, lbl: '3pm' },
        { h: 19, lbl: '7pm' },
        { h: 22.5, lbl: '10pm' }
      ].map((t) => (
        <text
          key={t.h}
          x={hourToX(t.h)}
          y={WAVE.h - 5}
          textAnchor="middle"
          fill="#8C847A"
          fontSize="8.5"
          fontWeight="600"
        >
          {t.lbl}
        </text>
      ))}
    </svg>
  );
}

// V2: small "ⓘ" button that opens an explanation of the number next to it
function InfoDot({ onClick, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[#8C847A] hover:text-[#6956C6] hover:bg-[#F1EEFC] transition shrink-0"
    >
      <Info className="w-3.5 h-3.5" />
    </button>
  );
}

// =========================================================
// V2: REAL AMBIENT SOUND (feedback: "the sounds didn't play").
// Generated live with the Web Audio API, so no audio files are needed.
// Browsers only allow audio after a click, so every button that can start
// sound calls ambient.unlock() inside its click handler.
// =========================================================
const ambient = (() => {
  let ctx = null;
  let master = null;
  let current = null; // { kind, stop }

  const unlock = () => {
    try {
      if (!ctx) {
        const AC = window.AudioContext || (window as any).webkitAudioContext; // older Safari
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch {
      /* audio is a nice-to-have: never break the app over it */
    }
  };

  // 4 seconds of looping noise: pink (soft rain) or brown (deep, wave-like)
  const noiseBuffer = (color) => {
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    if (color === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    } else {
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      }
    }
    return buf;
  };

  const start = (kind) => {
    const src = ctx.createBufferSource();
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const shape = ctx.createGain(); // slow swell for waves
    const fade = ctx.createGain(); // fade in / out
    fade.gain.value = 0;
    const extras = [];

    if (kind === 'Rain') {
      src.buffer = noiseBuffer('pink');
      filter.frequency.value = 3200;
      shape.gain.value = 0.55;
    } else {
      src.buffer = noiseBuffer('brown');
      filter.frequency.value = 700;
      shape.gain.value = 0.6;
      const lfo = ctx.createOscillator(); // one swell every ~11 s
      lfo.frequency.value = 0.09;
      const depth = ctx.createGain();
      depth.gain.value = 0.35;
      lfo.connect(depth);
      depth.connect(shape.gain);
      lfo.start();
      extras.push(lfo);
    }

    src.connect(filter);
    filter.connect(shape);
    shape.connect(fade);
    fade.connect(master);
    src.start();
    fade.gain.setTargetAtTime(1, ctx.currentTime, 0.4);

    return {
      kind,
      stop: () => {
        fade.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
        setTimeout(() => {
          try {
            src.stop();
            extras.forEach((n) => n.stop());
            fade.disconnect();
          } catch {
            /* already stopped */
          }
        }, 700);
      }
    };
  };

  // Make what plays match the app state: `kind` while `on`, otherwise silence
  const set = (kind, on) => {
    if (!ctx) return; // not unlocked by a click yet
    const want = on && kind && kind !== 'Quiet' ? kind : null;
    if ((current?.kind ?? null) === want) return;
    if (current) current.stop();
    current = want ? start(want) : null;
  };

  return { unlock, set };
})();

// Format decimal hour (e.g. 14.5 -> "2:30 PM")
function formatFriendlyTime(decimalHour) {
  const total = Math.round(decimalHour * 60); // V3: 9.999 is 10:00, not 9:00
  const hrs24 = Math.floor(total / 60);
  const mins = total % 60;
  const period = hrs24 >= 12 ? 'PM' : 'AM';
  const hrs12 = hrs24 % 12 === 0 ? 12 : hrs24 % 12;
  const mStr = String(mins).padStart(2, '0');
  return `${hrs12}:${mStr} ${period}`;
}

// Cute Custom SVG Expressive Mood Orb Character
function MindfulOrbCharacter({ moodType, accentColor, softColor }) {
  return (
    <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
      {/* Soft ambient aura ring */}
      <div
        className="absolute inset-0 rounded-full transition-all duration-500 animate-pulse"
        style={{
          backgroundColor: softColor,
          transform: 'scale(1.18)'
        }}
      />
      <svg viewBox="0 0 80 80" className="w-16 h-16 relative z-10 overflow-visible">
        <defs>
          <radialGradient id={`orbGrad-${moodType}`} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
            <stop offset="45%" stopColor={accentColor} stopOpacity="0.9" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="1" />
          </radialGradient>
        </defs>

        {/* Main soft organic circle */}
        <circle
          cx="40"
          cy="40"
          r="31"
          fill={`url(#orbGrad-${moodType})`}
          className="transition-all duration-500"
        />

        {/* Subtle highlight */}
        <ellipse
          cx="29"
          cy="26"
          rx="8"
          ry="4.5"
          transform="rotate(-25 29 26)"
          fill="#FFFFFF"
          opacity="0.45"
        />

        {/* Rosy cheeks */}
        <circle cx="25" cy="44" r="4" fill="#FFFFFF" opacity="0.35" />
        <circle cx="55" cy="44" r="4" fill="#FFFFFF" opacity="0.35" />

        {/* Expressive Eyes & Mouth based on Cognitive State */}
        {moodType === 'peak' && (
          <g stroke="#2D2A26" strokeWidth="2.6" strokeLinecap="round" fill="none">
            {/* Happy bright eyes */}
            <circle cx="29" cy="38" r="2.3" fill="#2D2A26" stroke="none" />
            <circle cx="51" cy="38" r="2.3" fill="#2D2A26" stroke="none" />
            {/* Joyful smile */}
            <path d="M 33 45 Q 40 51 47 45" />
            {/* Little sparkle above */}
            <path
              d="M 64 16 L 64 24 M 60 20 L 68 20"
              stroke="#E5B24C"
              strokeWidth="2.2"
            />
          </g>
        )}

        {moodType === 'steady' && (
          <g stroke="#2D2A26" strokeWidth="2.5" strokeLinecap="round" fill="none">
            {/* Serene curved eyes */}
            <path d="M 25 38 Q 29 34 33 38" />
            <path d="M 47 38 Q 51 34 55 38" />
            {/* Content gentle smile */}
            <path d="M 34 46 Q 40 50 46 46" />
          </g>
        )}

        {moodType === 'dip' && (
          <g stroke="#2D2A26" strokeWidth="2.4" strokeLinecap="round" fill="none">
            {/* Sleepy relaxed eyes */}
            <path d="M 25 39 Q 29 42 33 39" />
            <path d="M 47 39 Q 51 42 55 39" />
            {/* Tiny cozy mouth */}
            <path d="M 37 47 Q 40 49 43 47" />
          </g>
        )}

        {moodType === 'rest' && (
          <g stroke="#2D2A26" strokeWidth="2.3" strokeLinecap="round" fill="none">
            {/* Closed resting eyes */}
            <path d="M 25 39 Q 29 42 33 39" />
            <path d="M 47 39 Q 51 42 55 39" />
            {/* Peaceful 'o' breath mouth */}
            <circle cx="40" cy="47" r="2" fill="#2D2A26" stroke="none" />
            <text
              x="58"
              y="22"
              fill="#7A736B"
              fontSize="10"
              fontWeight="bold"
              stroke="none"
            >
              zZ
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

// Smooth SVG Catmull-Rom / Cubic Bezier path generator for the energy wave
function buildSmoothSvgPath(points) {
  if (!points || points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export default function App() {
  // Navigation & Helper State
  const [activeTab, setActiveTab] = useState('rhythm'); // 'rhythm' | 'queue' | 'tune' | 'focus'
  const [toast, setToast] = useState(null); // { id, msg, action?: { label, run } }
  const [sheet, setSheet] = useState(null); // V2 explanations: null | 'about' | 'clarity' | 'match' | 'fit'
  // V2 welcome tour: shown on the first visit (step 0..3), null = closed
  const [tourStep, setTourStep] = useState(() => {
    try {
      return localStorage.getItem(TOUR_KEY) ? null : 0;
    } catch {
      return 0;
    }
  });

  // Interactive Time Scrubber (6.0 = 6:00 AM to 23.0 = 11:00 PM)
  const [currentHour, setCurrentHour] = useState(9.5);

  // Predictive Model Inputs (Tune Tab + Home Quick Boosts), saved for today
  const [day, setDay] = useSaved(DAY_KEY, loadDay);
  const { sleepHours, sleepQuality, dayLoad, matcha, walk, nap } = day;
  const updateDay = (change) =>
    setDay((d) => ({
      ...d,
      ...(typeof change === 'function' ? change(d) : change),
      date: today()
    }));
  const setSleepHours = (f) => updateDay((d) => ({ sleepHours: f(d.sleepHours) }));
  const [chronotype, setChronotype] = useState(() => {
    try {
      return localStorage.getItem(CHRONO_KEY) || 'middle';
    } catch {
      return 'middle';
    }
  });
  const [tunePing, setTunePing] = useState(0); // bumps on every Tune change → feedback

  // Queue & Auto-Tagger State
  const [tasks, setTasks] = useSaved(TASKS_KEY, loadTasks);
  const [effortFilter, setEffortFilter] = useState('All'); // 'All' | 'Deep Flow' | 'Steady Rhythm' | 'Light & Cozy'
  const [newTaskInput, setNewTaskInput] = useState('');
  const [draftTaskPreview, setDraftTaskPreview] = useState(null);
  const [snoozedIds, setSnoozedIds] = useState([]); // V2 "Not now" suggestions
  const [showDone, setShowDone] = useState(false);

  // Mindful Sprint & Calibration State
  const [activeTaskId, setActiveTaskId] = useState('t1');
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSecs, setElapsedSecs] = useState(0);
  const [ambientSound, setAmbientSound] = useState('Rain'); // 'Rain' | 'Brown Noise' | 'Quiet'
  const [muted, setMuted] = useState(false);
  const [showReflectionSheet, setShowReflectionSheet] = useState(false);
  const [sprint, setSprint] = useState(null); // V3: the day and hour when the session started
  const [extraMins, setExtraMins] = useState(0); // V3: "+5m" makes the session longer

  // V3: the user's own check-ins. The app learns from them, and they can be exported
  // as CSV with the same columns as the training data.
  const [clarityLog, setClarityLog] = useSaved(CLARITY_LOG_KEY, () => loadList(CLARITY_LOG_KEY));
  const [sessionLog, setSessionLog] = useSaved(SESSION_LOG_KEY, () => loadList(SESSION_LOG_KEY));
  const [feltClarity, setFeltClarity] = useState(null); // check-in slider, null = closed

  // Trigger gentle toast message, optionally with an action such as "Undo"
  const notify = (msg, action = null) => {
    setToast({ id: Date.now(), msg, action });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.action ? 5000 : 3000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    try {
      localStorage.setItem(CHRONO_KEY, chronotype);
    } catch {
      /* private mode: keep it for this visit only */
    }
  }, [chronotype]);

  // Sprint timer. V3: follows the real clock, because browsers slow down timers in
  // background tabs and the old "+1 every second" lost time there.
  useEffect(() => {
    if (!isRunning) return;
    const startedAt = Date.now() - elapsedSecs * 1000;
    const tick = () => setElapsedSecs(Math.floor((Date.now() - startedAt) / 1000));
    const interval = setInterval(tick, 500);
    return () => clearInterval(interval);
  }, [isRunning, sprint]); // eslint-disable-line react-hooks/exhaustive-deps

  // =========================================================
  // 1. PREDICTIVE COGNITIVE RHYTHM MODEL (6:00 AM – 11:00 PM)
  // =========================================================
  const chronoInfo = CHRONOTYPES.find((c) => c.id === chronotype) || CHRONOTYPES[1];

  // Everything the trained model needs, in one object
  const modelInputs = useMemo(
    () => ({ chronotype, sleepHours, sleepQuality, dayLoad, matcha, walk, nap }),
    [chronotype, sleepHours, sleepQuality, dayLoad, matcha, walk, nap]
  );

  // V3: what the check-ins say about this user compared with the average person
  const clarityShift = useMemo(() => personalClarity(clarityLog), [clarityLog]);
  const matchShift = useMemo(
    () =>
      Object.fromEntries(EFFORTS.map((e) => [e, personalMatch(sessionLog, e, clarityShift)])),
    [sessionLog, clarityShift]
  );
  const fitScore = useMemo(() => personalFit(clarityLog), [clarityLog]);
  const checkinCount = clarityLog.length + sessionLog.length;

  const predictAtHour = useMemo(
    () => (h) => ({ hour: h, clarity: Math.round(predictClarity(h, modelInputs, clarityShift)) }),
    [modelInputs, clarityShift]
  );

  // The wave from 6:00 to 23:00, one prediction every half hour
  const waveData = useMemo(() => HOURS.map(predictAtHour), [predictAtHour]);

  // V2: the same wave for a "typical day", drawn dashed in Tune for comparison
  const baselineWave = useMemo(
    () =>
      HOURS.map((h) => ({
        hour: h,
        clarity: Math.round(predictClarity(h, { ...TYPICAL_DAY, chronotype }, clarityShift))
      })),
    [chronotype, clarityShift]
  );

  const currentPrediction = useMemo(
    () => predictAtHour(currentHour),
    [predictAtHour, currentHour]
  );

  // V2: the parts that add up to the current Clarity % (shown in "ⓘ")
  const currentBreakdown = useMemo(
    () => explainClarity(currentHour, modelInputs, clarityShift),
    [currentHour, modelInputs, clarityShift]
  );

  // V3: the time presets are read off the model's typical day for this rhythm type,
  // so "Morning Peak" really is the predicted peak
  const timePresets = useMemo(() => {
    const best = (from, to, sign) =>
      baselineWave
        .filter((p) => p.hour >= from && p.hour <= to)
        .reduce((a, b) => (sign * b.clarity > sign * a.clarity ? b : a)).hour;
    const morning = best(6, 14, 1);
    const midday = best(morning, Math.min(morning + 7, 19), -1);
    const evening = best(midday, 23, 1);
    const hours = { morning, midday, evening, winddown: Math.min(23, evening + 3) };
    return TIME_PRESETS.map((p) => ({
      ...p,
      hour: hours[p.id],
      timeLabel: formatFriendlyTime(hours[p.id])
    }));
  }, [baselineWave]);

  // Psychological Aura State based on current predicted clarity & time
  const brainAura = useMemo(() => {
    const c = currentPrediction.clarity;
    if (c >= 78) {
      return {
        moodType: 'peak',
        title: 'Bright & Sharp',
        subtitle: 'Deep Flow Window',
        accent: '#8474D4', // Soft Lavender
        softBg: '#F1EEFC',
        border: '#DFD8F8',
        pillText: '#5E4BB5',
        summary:
          'Your analytical clarity is peaking—ideal for complex proofs, coding, or deep problem solving.'
      };
    }
    if (c >= 58) {
      return {
        moodType: 'steady',
        title: 'Creative Glow',
        subtitle: 'Steady Rhythm',
        accent: '#689F84', // Matcha Sage
        softBg: '#EBF5F0',
        border: '#CDE4D8',
        pillText: '#3E6E57',
        summary:
          'Your mind is in an associative, balanced state—wonderful for writing, synthesis, and design.'
      };
    }
    if (c >= 38) {
      return {
        moodType: 'dip',
        title: 'Afternoon Cloud',
        subtitle: 'Gentle Recharge Zone',
        accent: '#E68A70', // Warm Peach
        softBg: '#FDF0EC',
        border: '#F5D5CB',
        pillText: '#B8563B',
        summary:
          'Natural circadian dip. Be kind to your brain—switch to cozy, low-friction tasks or take a sunlight walk.'
      };
    }
    return {
      moodType: 'rest',
      title: 'Cozy Wind-Down',
      subtitle: 'Rest & Light Prep',
      accent: '#E5B24C', // Honey Butter
      softBg: '#FDF6E4',
      border: '#F3E2B8',
      pillText: '#9C711B',
      summary:
        'Mental bandwidth is winding down for sleep. Wrap up with 10-minute tidy tasks or unplug.'
    };
  }, [currentPrediction.clarity]);

  // Forecast insights for the Tune tab
  const forecastSummary = useMemo(() => {
    let bestPt = waveData[0];
    for (const pt of waveData) {
      if (pt.clarity > bestPt.clarity) bestPt = pt;
    }
    // V3: the lowest point in the 7 hours after the peak. (V2 started the search from
    // the 6 AM value, so on bad nights it could suggest a break at 6 AM.)
    const afternoon = waveData.filter(
      (p) => p.hour > bestPt.hour && p.hour <= Math.min(bestPt.hour + 7, 19)
    );
    const dipPt = (afternoon.length ? afternoon : waveData).reduce((a, b) =>
      b.clarity < a.clarity ? b : a
    );
    return {
      peakWindow: `${formatFriendlyTime(Math.max(6, bestPt.hour - 1))} – ${formatFriendlyTime(
        Math.min(22, bestPt.hour + 1.5)
      )}`,
      peakClarity: bestPt.clarity,
      rechargeWindow: `${formatFriendlyTime(dipPt.hour)} (${dipPt.clarity}% Clarity)`
    };
  }, [waveData]);

  // =========================================================
  // 2. RECOMMENDER SYSTEM (MIND-MATCH TASK ROUTER)
  // =========================================================
  const recommendedTasks = useMemo(() => {
    const c = currentPrediction.clarity;
    const uncompleted = tasks.filter((t) => !t.completed);

    const scored = uncompleted.map((task) => {
      // V3: the trained model predicts how a session on this task would feel now
      const chances = predictSession(c, task.effortType, task.durationMins);
      const personal = matchShift[task.effortType];
      const exact = brainMatch(c, task.effortType, task.durationMins, personal);
      const matchScore = Math.round(exact);
      const [draining, , flow] = chances;
      const pct = (p) => `${Math.round(p * 100)}%`;
      const windowLabel = formatWindow(
        bestWindow(waveData, task.effortType, task.durationMins, personal)
      );

      // Friendly 1-sentence reason why this task fits (or does not fit) right now
      let whyText = '';
      if (draining >= 0.4) {
        whyText = `${pct(draining)} chance this feels draining now. Better saved for ${windowLabel}.`;
      } else if (flow >= 0.4) {
        whyText = `${pct(flow)} chance of effortless flow at your ${c}% clarity.`;
      } else {
        whyText = `${pct(1 - draining)} chance this ${task.durationMins}m session feels good at your ${c}% clarity.`;
      }

      return { ...task, exact, matchScore, whyText, windowLabel, chances, personal };
    });

    return scored.sort((a, b) => b.exact - a.exact);
  }, [tasks, currentPrediction.clarity, waveData, matchShift]);

  // V2: suggestions on the Rhythm tab skip tasks the user said "Not now" to
  const rhythmSuggestions = useMemo(
    () => recommendedTasks.filter((t) => !snoozedIds.includes(t.id)),
    [recommendedTasks, snoozedIds]
  );
  const doneTasks = tasks.filter((t) => t.completed);

  // Active task in Focus Tab
  const activeTask = useMemo(() => {
    return (
      recommendedTasks.find((t) => t.id === activeTaskId) || recommendedTasks[0] || null
    );
  }, [recommendedTasks, activeTaskId]);

  // =========================================================
  // 3. AI AUTO-TAGGER FOR NEW TASKS (QUEUE TAB)
  // =========================================================
  const handlePreviewNewTask = (textOverride?: string) => {
    const text = (textOverride ?? newTaskInput).trim();
    if (!text) {
      notify('Type a task or tap a sample chip below!');
      return;
    }
    setNewTaskInput(text);
    // V3: whole-word starts, so "decode" is not "code" and "model" does not match "remodel",
    // plus common study words in English and Greek
    const lower = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const has = (words) =>
      new RegExp(`(^|[^\\p{L}])(${words.join('|')})`, 'u').test(lower);
    let effortType = 'Steady Rhythm';
    if (has(DEEP_WORDS)) effortType = 'Deep Flow';
    else if (has(LIGHT_WORDS)) effortType = 'Light & Cozy';

    setDraftTaskPreview({
      title: text,
      effortType,
      guessedEffort: effortType,
      ...EFFORT_DEFAULTS[effortType]
    });
  };

  // V2: the user can overrule the Auto-Tagger's guess before saving
  const changeDraftEffort = (type) => {
    setDraftTaskPreview((d) => (d ? { ...d, effortType: type, ...EFFORT_DEFAULTS[type] } : d));
  };

  const handleAddDraftTask = () => {
    if (!draftTaskPreview) return;
    const { guessedEffort, ...draft } = draftTaskPreview;
    const created = {
      id: `t_${Date.now()}`,
      ...draft,
      completed: false
    };
    setTasks((prev) => [created, ...prev]);
    setNewTaskInput('');
    setDraftTaskPreview(null);
    notify(`Added "${created.title}" (${created.effortType})`);
  };

  // V2: finish or remove tasks, each with Undo
  const completeTask = (task) => {
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, completed: true, completedOn: today() } : t)));
    notify(`Done: ${task.title}`, {
      label: 'Undo',
      run: () =>
        setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, completed: false } : t)))
    });
  };

  const deleteTask = (task) => {
    const index = tasks.findIndex((t) => t.id === task.id);
    const original = tasks[index];
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
    notify(`Deleted: ${task.title}`, {
      label: 'Undo',
      run: () =>
        setTasks((prev) => {
          const next = [...prev];
          next.splice(Math.min(index, next.length), 0, original);
          return next;
        })
    });
  };

  // V2: reject a suggestion ("Not now") so the next best one shows
  const snoozeTask = (task) => {
    setSnoozedIds((ids) => [...ids, task.id]);
    notify('Hidden for now. Here’s the next best match', {
      label: 'Undo',
      run: () => setSnoozedIds((ids) => ids.filter((i) => i !== task.id))
    });
  };

  // V3: remember the conditions at the start, they are what the check-in is about
  const beginSession = (task) => {
    setActiveTaskId(task.id);
    setSprint({ ...modelInputs, hour: currentHour });
    setExtraMins(0);
    setElapsedSecs(0);
    setShowReflectionSheet(false);
    setIsRunning(true);
  };
  const endSession = () => {
    setIsRunning(false);
    setElapsedSecs(0);
    setExtraMins(0);
    setSprint(null);
    setShowReflectionSheet(false);
  };

  // V3: a session ends if its task was finished or deleted in Queue
  const goalSecs = activeTask ? (activeTask.durationMins + extraMins) * 60 : 0;
  useEffect(() => {
    if (sprint && activeTask?.id !== activeTaskId) endSession();
  }, [sprint, activeTask, activeTaskId]);

  // V3: the planned time is up: stop and ask how it felt
  useEffect(() => {
    if (!isRunning || !goalSecs || elapsedSecs < goalSecs) return;
    setIsRunning(false);
    setElapsedSecs(goalSecs); // the laptop may have been asleep past the end
    setShowReflectionSheet(true);
    notify('Time is up. How did it feel? (+5m to keep going)');
  }, [isRunning, elapsedSecs, goalSecs]);

  // Start a Mindful Focus Sprint
  const startFocusSprint = (task) => {
    ambient.unlock(); // inside the click, so the browser allows sound
    beginSession(task);
    setActiveTab('focus');
    notify(`Entering Mindful Focus: ${task.title}`);
  };

  // V2: Tune changes give instant feedback (toast + the wave flashes)
  const tune = (apply) => {
    apply();
    setTunePing((n) => n + 1);
  };
  useEffect(() => {
    if (!tunePing) return;
    // Runs after the re-render, so forecastSummary is already the new forecast
    notify(
      `Energy wave updated • peak ${forecastSummary.peakWindow}, up to ${forecastSummary.peakClarity}%`
    );
  }, [tunePing]); // eslint-disable-line react-hooks/exhaustive-deps

  // V2: end of the welcome tour; land on the user's own morning peak
  const finishTour = () => {
    try {
      localStorage.setItem(TOUR_KEY, '1');
    } catch {
      /* fine: the tour may show again next visit */
    }
    setTourStep(null);
    setActiveTab('rhythm');
    setCurrentHour(timePresets[0].hour);
  };

  // Ambient sound follows the timer: plays while a session runs
  const soundOn = isRunning && !muted && ambientSound !== 'Quiet';
  useEffect(() => {
    ambient.set(ambientSound, soundOn);
  }, [ambientSound, soundOn]);
  useEffect(() => () => ambient.set(null, false), []);

  // Complete session & teach the recommender
  const handleReflectionChoice = (outcome) => {
    if (!activeTask) return;
    const effort = activeTask.effortType;
    const entry = {
      ...(sprint || { ...modelInputs, hour: currentHour }),
      at: new Date().toISOString(),
      effort,
      durationMins: activeTask.durationMins,
      outcome
    };
    setSessionLog((log) => [...log, entry]);
    setTasks((prev) =>
      prev.map((t) =>
        t.id === activeTask.id ? { ...t, completed: true, completedOn: today() } : t
      )
    );
    endSession();
    const change =
      personalMatch([...sessionLog, entry], effort, clarityShift) - matchShift[effort];
    notify(
      `Check-in saved. ${effort} tasks now rank ${Math.abs(change).toFixed(1)} points ${change >= 0 ? 'higher' : 'lower'} for you`
    );
  };

  // V3: "how clear do you feel?" The answer moves the user's own wave
  const saveClarityCheckin = () => {
    const entry = {
      ...modelInputs,
      hour: currentHour,
      rating: feltClarity,
      at: new Date().toISOString()
    };
    const before = currentPrediction.clarity;
    const after = Math.round(
      predictClarity(currentHour, modelInputs, personalClarity([...clarityLog, entry]))
    );
    setClarityLog((log) => [...log, entry]);
    setFeltClarity(null);
    notify(
      after === before
        ? 'Saved. That is what ChronoLoad expected'
        : `Saved. Your whole wave moved: ${before}% → ${after}% at this hour`,
      { label: 'Undo', run: () => setClarityLog((log) => log.filter((c) => c !== entry)) }
    );
  };

  // V3: the lift comes from the model with today's inputs (V2 showed fixed numbers)
  const boostMessage = (b) => {
    const gains = HOURS.map((h) => ({
      h,
      gain:
        predictClarity(h, { ...modelInputs, [b.id]: true }, clarityShift) -
        predictClarity(h, modelInputs, clarityShift)
    }));
    const top = gains.reduce((a, c) => (c.gain > a.gain ? c : a));
    return `Added ${b.name}: up to +${Math.round(top.gain)}% clarity, around ${formatFriendlyTime(top.h)}`;
  };

  // V3: jump to the real time (inside the app's 6:00 to 23:00)
  const goToNow = () => {
    const d = new Date();
    const h = d.getHours() + d.getMinutes() / 60;
    setCurrentHour(clamp(Math.round(h * 2) / 2, 6, 23));
    if (h < 5.75 || h > 23.25) notify('ChronoLoad covers 6 AM to 11 PM, so this is the closest time');
  };

  const downloadCsv = (kind) => {
    const url = URL.createObjectURL(
      new Blob([checkinsToCsv(kind, clarityLog, sessionLog)], { type: 'text/csv' })
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = kind === 'clarity' ? 'clarity_checkins.csv' : 'focus_sessions.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const clearCheckins = () => {
    const old = [clarityLog, sessionLog];
    setClarityLog([]);
    setSessionLog([]);
    setSheet(null);
    notify('Check-ins deleted. Back to the average model', {
      label: 'Undo',
      run: () => {
        setClarityLog(old[0]);
        setSessionLog(old[1]);
      }
    });
  };

  const formatTimerMMSS = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // ---------------------------------------------------------
  // V2: numbers for the "ⓘ" explanation sheets
  // ---------------------------------------------------------
  const fmtSigned = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

  // Clarity: each part rounded; the first row absorbs the rounding so the rows add up
  const clarityRows = (() => {
    const b = currentBreakdown;
    const r = { ...b };
    for (const k of Object.keys(r)) r[k] = Math.round(r[k]);
    const typical = r.total - r.sleep - r.quality - r.load - r.boosts - r.personal;
    return { ...r, typical, capped: r.total !== currentPrediction.clarity };
  })();

  // Brain Match: a worked example with the task the app suggests right now
  const matchExample = rhythmSuggestions[0] || recommendedTasks[0] || null;

  // V3: the branch of the decision tree this task ended up in, in words
  const matchBranch = (() => {
    if (!matchExample) return null;
    const b = explainSession(
      currentPrediction.clarity,
      matchExample.effortType,
      matchExample.durationMins
    );
    const [lo, hi] = b.minutes;
    const length =
      lo > 0 && hi < Infinity
        ? `, ${Math.ceil(lo)}–${Math.floor(hi)} min`
        : lo > 0
          ? `, ${Math.ceil(lo)} min or longer`
          : hi < Infinity
            ? `, up to ${Math.floor(hi)} min`
            : '';
    return {
      sessions: b.sessions,
      text: `${b.kinds.join(' or ')}, clarity ${Math.round(b.clarity[0])}–${Math.round(b.clarity[1])}%${length}`
    };
  })();

  // Escape closes an explanation sheet
  useEffect(() => {
    if (!sheet) return;
    const onKey = (e) => e.key === 'Escape' && setSheet(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheet]);

  return (
    <div
      className="min-h-[100dvh] flex flex-col lg:flex-row items-center justify-center sm:p-6 gap-6 font-sans selection:bg-[#E5DFF8]"
      style={{
        backgroundColor: '#F3EDE2',
        color: '#2D2A26'
      }}
    >
      {/* =====================================================================
          DESKTOP-ONLY INTRO CARD (V2)
          V1 repeated the in-app controls here ("Demo Jumpers", Matcha), which
          made the page look like two apps. V2 keeps only a short description,
          and hides the card below 1024px so phones show just the app.
      ====================================================================== */}
      <div className="hidden lg:flex w-[320px] flex-col gap-3.5">
        <div
          className="rounded-3xl p-5 border shadow-sm"
          style={{
            backgroundColor: '#FAF6F0',
            borderColor: '#E6DEC8'
          }}
        >
          <div className="flex items-center gap-2.5 mb-2.5">
            <div
              className="w-9 h-9 rounded-2xl flex items-center justify-center text-lg shadow-sm"
              style={{ backgroundColor: '#F1EEFC', color: '#6956C6' }}
            >
              🧠
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-[#2D2A26]">
                ChronoLoad
              </h1>
              <p className="text-xs text-[#7A736B]">
                Mindful Cognitive Rhythm & Task Router
              </p>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#5C554E]">
            A gentle planner that forecasts your{' '}
            <strong className="text-[#2D2A26]">daily mental clarity wave</strong> and
            suggests the task that fits how your brain feels right now.
          </p>

          <div className="mt-3.5 pt-3 border-t border-[#EAE2D3] space-y-2 text-xs leading-relaxed text-[#5C554E]">
            <p>
              👉 This is a clickable prototype. Everything happens{' '}
              <strong className="text-[#2D2A26]">inside the phone</strong>.
            </p>
            <p>
              Lost? Tap{' '}
              <span className="inline-flex items-center gap-0.5 font-bold text-[#6956C6]">
                <CircleHelp className="w-3.5 h-3.5" /> Help
              </span>{' '}
              in the app for the tour and for how every number is calculated.
            </p>
          </div>

          <a
            href="https://github.com/cslayer0/hw1#readme"
            target="_blank"
            rel="noreferrer"
            className="mt-3.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#6956C6] hover:underline"
          >
            <span>Version 3 · now running on trained models</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* =====================================================================
          CENTERED MOBILE PHONE MOCKUP (390px Wide, Warm Oat Aesthetic)
          V2: on a real phone (< 640px) the app fills the screen with no fake
          phone frame or fake status bar.
      ====================================================================== */}
      <div
        className="relative w-full sm:w-[390px] h-[100dvh] sm:h-[820px] sm:max-h-[94vh] sm:rounded-[48px] sm:border-[10px] sm:shadow-2xl flex flex-col overflow-hidden select-none"
        style={{
          backgroundColor: '#FAF6F0',
          borderColor: '#E2D9C8',
          boxShadow: '0 25px 60px -15px rgba(92, 78, 58, 0.18)'
        }}
      >
        {/* Subtle Phone Top Speaker Pill */}
        <div className="hidden sm:flex items-center justify-center pt-2.5 pb-1">
          <div
            className="w-24 h-4 rounded-full flex items-center justify-end px-2"
            style={{ backgroundColor: '#EAE2D3' }}
          >
            <div
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: brainAura.accent }}
            />
          </div>
        </div>

        {/* PHONE STATUS BAR (simulated, so only inside the desktop phone frame) */}
        <div className="hidden sm:flex px-6 pt-2 pb-1 items-center justify-between text-xs font-semibold text-[#5C554E]">
          <span>{formatFriendlyTime(currentHour)}</span>
          <div className="flex items-center gap-1.5">
            <Signal className="w-3.5 h-3.5" />
            <Wifi className="w-3.5 h-3.5" />
            <BatteryCharging className="w-4 h-4 text-[#689F84]" />
          </div>
        </div>

        {/* V2 APP HEADER: name + Help (tour, how the numbers work) */}
        <div className="px-4 pt-3 sm:pt-1 pb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className="w-7 h-7 rounded-xl flex items-center justify-center text-sm"
              style={{ backgroundColor: '#F1EEFC' }}
            >
              🧠
            </span>
            <span className="text-sm font-extrabold tracking-tight text-[#2D2A26]">
              ChronoLoad
            </span>
          </div>
          <button
            onClick={() => setSheet('about')}
            aria-label="Help: how ChronoLoad works"
            className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-full border transition hover:opacity-80"
            style={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2D9C8',
              color: '#5C554E'
            }}
          >
            <CircleHelp className="w-3.5 h-3.5 text-[#8474D4]" />
            <span>Help</span>
          </button>
        </div>

        {/* SOFT FLOATING TOAST PILL (V2: can carry an "Undo" action) */}
        {toast && (
          <div
            key={toast.id}
            role="status"
            className="absolute top-12 left-5 right-5 z-50 px-4 py-2.5 rounded-2xl border shadow-md flex items-center justify-between gap-2 text-xs font-medium animate-fade-in"
            style={{
              backgroundColor: '#2D2A26',
              color: '#FAF6F0',
              borderColor: '#4A453F'
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-3.5 h-3.5 text-[#E5B24C] shrink-0" />
              <span>{toast.msg}</span>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              {toast.action && (
                <button
                  onClick={() => {
                    toast.action.run();
                    setToast(null);
                  }}
                  className="font-bold text-[#E5B24C] hover:underline flex items-center gap-1"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>{toast.action.label}</span>
                </button>
              )}
              <button
                onClick={() => setToast(null)}
                aria-label="Dismiss message"
                className="opacity-70 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* ===================================================================
            MAIN SCROLLABLE APP VIEWPORT
        ==================================================================== */}
        <div className="flex-1 overflow-y-auto px-4 pt-1 pb-4 space-y-4">
          {/* =================================================================
              TAB 1: RHYTHM (HOME — BRAIN AURA + ENERGY WAVE + TOP TASK MATCH)
          ================================================================== */}
          {activeTab === 'rhythm' && (
            <>
              {/* 1. EXPRESSIVE BRAIN AURA HEADER CARD */}
              <div
                className="rounded-3xl p-4 border transition-all duration-500"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderColor: brainAura.border,
                  boxShadow: '0 8px 24px -6px rgba(132, 116, 212, 0.08)'
                }}
              >
                <div className="flex items-center gap-3.5">
                  <MindfulOrbCharacter
                    moodType={brainAura.moodType}
                    accentColor={brainAura.accent}
                    softColor={brainAura.softBg}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                        style={{
                          backgroundColor: brainAura.softBg,
                          color: brainAura.pillText
                        }}
                      >
                        {currentPrediction.clarity}% Clarity
                      </span>
                      <InfoDot
                        label="How is Clarity calculated?"
                        onClick={() => setSheet('clarity')}
                      />
                      <span className="text-[11px] font-medium text-[#7A736B]">
                        • {formatFriendlyTime(currentHour)}
                      </span>
                    </div>
                    <h2 className="text-lg font-extrabold tracking-tight text-[#2D2A26] mt-1">
                      {brainAura.title}
                    </h2>
                    <p className="text-xs text-[#7A736B] font-medium">
                      {brainAura.subtitle}
                    </p>
                  </div>
                </div>

                <p
                  className="text-xs leading-relaxed mt-3 p-2.5 rounded-2xl"
                  style={{
                    backgroundColor: brainAura.softBg,
                    color: '#3D3833'
                  }}
                >
                  {brainAura.summary}
                </p>

                {/* V3: the check-in that teaches the clarity model about this user */}
                {feltClarity === null ? (
                  <button
                    onClick={() => setFeltClarity(Math.round(currentPrediction.clarity / 5) * 5)}
                    className="mt-2.5 w-full py-2 rounded-2xl text-xs font-bold border transition hover:opacity-80"
                    style={{ backgroundColor: '#FFFFFF', borderColor: brainAura.border, color: '#5C554E' }}
                  >
                    Does {currentPrediction.clarity}% feel right? Tell ChronoLoad
                  </button>
                ) : (
                  <div
                    className="mt-2.5 rounded-2xl p-3 border animate-fade-in"
                    style={{ backgroundColor: '#FAF6F0', borderColor: '#E6DEC8' }}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="felt" className="font-bold text-[#2D2A26]">
                        How clear do you feel at {formatFriendlyTime(currentHour)}?
                      </label>
                      <span className="font-extrabold text-[#2D2A26] tabular-nums">{feltClarity}%</span>
                    </div>
                    <input
                      id="felt"
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={feltClarity}
                      onChange={(e) => setFeltClarity(Number(e.target.value))}
                      className="cl-range w-full mt-2"
                      style={rangeStyle(brainAura.accent, feltClarity)}
                    />
                    <div className="flex justify-between text-[10px] text-[#8C847A]">
                      <span>Foggy</span>
                      <span>Razor sharp</span>
                    </div>
                    <div className="flex gap-2 mt-2">
                      <button
                        onClick={() => setFeltClarity(null)}
                        className="px-4 py-1.5 rounded-xl text-xs font-bold border bg-white"
                        style={{ borderColor: '#E2D9C8', color: '#5C554E' }}
                      >
                        Cancel
                      </button>
                      <button
                        onClick={saveClarityCheckin}
                        className="flex-1 py-1.5 rounded-xl text-xs font-bold text-white"
                        style={{ backgroundColor: '#8474D4' }}
                      >
                        Save check-in
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 2. INTERACTIVE PREDICTIVE ENERGY WAVE CARD */}
              <div
                className="rounded-3xl p-4 border"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#EDE6DB',
                  boxShadow: '0 6px 20px -6px rgba(92, 78, 58, 0.05)'
                }}
              >
                <div className="flex items-center justify-between mb-1">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#7A736B]">
                      Today’s Energy Wave
                    </h3>
                    <p className="text-[11px] text-[#9A9288]">
                      Drag slider to preview your brain state across the day
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className="text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap"
                      style={{
                        backgroundColor: '#F5EFE6',
                        color: '#2D2A26'
                      }}
                    >
                      {formatFriendlyTime(currentHour)}
                    </span>
                    <button
                      onClick={goToNow}
                      title="Jump to the time it is right now"
                      className="text-[10px] font-bold px-2 py-1 rounded-full border transition hover:opacity-80 flex items-center gap-1"
                      style={{ borderColor: '#DCD4F7', color: '#6956C6', backgroundColor: '#FFFFFF' }}
                    >
                      <Clock className="w-3 h-3" /> Now
                    </button>
                  </div>
                </div>

                {/* Smooth Pastel Wave SVG */}
                <div
                  className="rounded-2xl p-2 mt-2 border"
                  style={{
                    backgroundColor: '#FAF6F0',
                    borderColor: '#EFE8DC'
                  }}
                >
                  <EnergyWaveSvg
                    id="rhythm"
                    data={waveData}
                    accent={brainAura.accent}
                    softBg={brainAura.softBg}
                    markerHour={currentHour}
                    markerClarity={currentPrediction.clarity}
                  />
                </div>

                {/* Clean Time Scrubber Slider */}
                <div className="mt-3 px-1">
                  <input
                    type="range"
                    min="6.0"
                    max="23.0"
                    step="0.5"
                    aria-label="Time of day"
                    aria-valuetext={formatFriendlyTime(currentHour)}
                    value={currentHour}
                    onChange={(e) => setCurrentHour(parseFloat(e.target.value))}
                    className="cl-range w-full"
                    style={rangeStyle(brainAura.accent, ((currentHour - 6) / 17) * 100)}
                  />
                </div>

                {/* 4 Friendly Time Presets */}
                <div className="grid grid-cols-4 gap-1.5 mt-2.5">
                  {timePresets.map((preset) => {
                    const active = Math.abs(currentHour - preset.hour) < 0.3;
                    return (
                      <button
                        key={preset.id}
                        title={`${preset.label} · ${preset.timeLabel}`}
                        onClick={() => setCurrentHour(preset.hour)}
                        className="py-1.5 px-1 rounded-2xl text-[10px] font-bold border transition flex flex-col items-center gap-0.5"
                        style={{
                          backgroundColor: active ? brainAura.softBg : '#FAF6F0',
                          borderColor: active ? brainAura.accent : '#EDE6DB',
                          color: active ? '#2D2A26' : '#7A736B'
                        }}
                      >
                        <span>{preset.icon}</span>
                        <span>{preset.label.split(' ')[0]}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Gentle Micro-Boost Pills right on the Home screen
                    (V2: wrap onto a second line instead of a cut-off sideways scroll) */}
                <div className="mt-3 pt-2.5 border-t border-[#F0E9DF]">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-semibold text-[#8C847A]">
                      Gentle Boosts
                    </span>
                    <span className="text-[10px] text-[#9A9288]">tap to add to today</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'matcha', label: '🍵 Matcha', name: 'Matcha', bg: '#EBF5F0', line: '#689F84', text: '#3E6E57' },
                      { id: 'walk', label: '☀️ 15m Walk', name: '15m Walk', bg: '#FDF6E4', line: '#E5B24C', text: '#946A16' },
                      { id: 'nap', label: '☁️ Power Nap', name: 'Power Nap', bg: '#F1EEFC', line: '#8474D4', text: '#5E4BB5' }
                    ].map((b) => {
                      const on = day[b.id];
                      return (
                        <button
                          key={b.id}
                          aria-pressed={on}
                          onClick={() => {
                            updateDay({ [b.id]: !on });
                            notify(on ? `Removed ${b.name}` : boostMessage(b));
                          }}
                          className="text-[10px] font-semibold px-2.5 py-1 rounded-full border transition shrink-0"
                          style={{
                            backgroundColor: on ? b.bg : '#FAF6F0',
                            borderColor: on ? b.line : '#E6DEC8',
                            color: on ? b.text : '#6E675F'
                          }}
                        >
                          {b.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 3. RECOMMENDER SYSTEM: BEST TASK FOR YOUR BRAIN RIGHT NOW */}
              <div>
                <div className="flex items-center justify-between px-1 mb-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#2D2A26] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#8474D4]" />
                      <span>Matched to Your Brain Now</span>
                    </h3>
                    <p className="text-[11px] text-[#7A736B]">
                      Auto-ranked for {formatFriendlyTime(currentHour)} ({currentPrediction.clarity}% clarity)
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab('queue')}
                    className="text-xs font-bold text-[#6956C6] hover:underline flex items-center"
                  >
                    <span>See all</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* V2: one action, one name. V1 said "Start Focus" here and
                    "Begin" elsewhere for the same thing. */}
                <p className="px-1 mb-2 text-[10px] text-[#8C847A] flex items-center gap-1">
                  <Play className="w-2.5 h-2.5 fill-current" />
                  <span>
                    <strong className="text-[#5C554E]">Start focus</strong> opens a timer with
                    ambient sound for that task.
                  </span>
                </p>

                {/* #1 Hero Recommended Task Card */}
                {rhythmSuggestions[0] && (() => {
                  const topTask = rhythmSuggestions[0];
                  const st = EFFORT_STYLES[topTask.effortType];
                  return (
                    <div
                      className="rounded-3xl p-4 border transition-all duration-300 mb-2.5"
                      style={{
                        backgroundColor: '#FFFFFF',
                        borderColor: st.border,
                        boxShadow: '0 10px 25px -8px rgba(92, 78, 58, 0.08)'
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="text-[10px] font-bold px-2.5 py-0.5 rounded-full"
                            style={{
                              backgroundColor: st.badgeBg,
                              color: st.badgeText
                            }}
                          >
                            {topTask.emoji} {topTask.effortType}
                          </span>
                          <span className="text-[11px] text-[#7A736B] font-medium">
                            • {topTask.durationMins} min
                          </span>
                        </div>
                        <div className="flex items-center gap-0.5">
                          <span
                            className="text-xs font-extrabold px-2.5 py-0.5 rounded-full"
                            style={{
                              backgroundColor: '#EBF5F0',
                              color: '#3E6E57'
                            }}
                          >
                            {topTask.matchScore}% Brain Match
                          </span>
                          <InfoDot
                            label="How is Brain Match calculated?"
                            onClick={() => setSheet('match')}
                          />
                        </div>
                      </div>

                      <h4 className="text-sm font-bold text-[#2D2A26] leading-snug">
                        {topTask.title}
                      </h4>

                      <p className="text-xs text-[#6E675F] mt-1.5 leading-relaxed">
                        {topTask.whyText}
                      </p>

                      <div className="mt-3 pt-2.5 border-t border-[#F2ECE1]">
                        <div className="text-[11px] text-[#8C847A] mb-2">
                          Best 2 hours today: {topTask.windowLabel}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => snoozeTask(topTask)}
                            title="Hide this suggestion and show the next best one"
                            className="px-4 py-2 rounded-2xl text-xs font-bold border transition hover:opacity-80"
                            style={{
                              backgroundColor: '#FAF6F0',
                              borderColor: '#E2D9C8',
                              color: '#5C554E'
                            }}
                          >
                            Not now
                          </button>
                          <button
                            onClick={() => startFocusSprint(topTask)}
                            title="Start a timed focus session for this task"
                            className="flex-1 px-3.5 py-2 rounded-2xl text-xs font-bold text-white flex items-center justify-center gap-1.5 shadow-sm transition hover:opacity-95"
                            style={{ backgroundColor: st.accent }}
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>Start focus</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* V2 empty state: everything done or hidden */}
                {!rhythmSuggestions.length && (
                  <div
                    className="rounded-3xl p-4 border text-center text-xs text-[#5C554E] mb-2.5"
                    style={{ backgroundColor: '#FFFFFF', borderColor: '#EDE6DB' }}
                  >
                    🎉 Nothing left to suggest right now.{' '}
                    <button
                      onClick={() => setActiveTab('queue')}
                      className="font-bold text-[#6956C6] hover:underline"
                    >
                      Add a task in Queue
                    </button>
                  </div>
                )}

                {/* 2 Secondary Recommended Tasks */}
                <div className="space-y-2">
                  {rhythmSuggestions.slice(1, 3).map((task) => {
                    const st = EFFORT_STYLES[task.effortType];
                    return (
                      <div
                        key={task.id}
                        className="rounded-2xl p-3 border transition"
                        style={{
                          backgroundColor: '#FFFFFF',
                          borderColor: '#EDE6DB'
                        }}
                      >
                        {/* badges get their own full-width line, so they never break */}
                        <div className="flex items-center gap-1.5 mb-1 whitespace-nowrap">
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                            style={{
                              backgroundColor: st.badgeBg,
                              color: st.badgeText
                            }}
                          >
                            {task.emoji} {task.effortType}
                          </span>
                          <span className="text-[10px] font-bold text-[#689F84]">
                            {task.matchScore}% Match
                          </span>
                          <span className="text-[10px] text-[#8C847A]">
                            • {task.durationMins}m
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1 text-xs font-bold text-[#2D2A26] truncate">
                            {task.title}
                          </div>
                          <button
                            onClick={() => startFocusSprint(task)}
                            title="Start a timed focus session for this task"
                            className="px-3 py-1.5 rounded-xl text-xs font-bold border transition shrink-0 flex items-center gap-1"
                            style={{
                              backgroundColor: '#FAF6F0',
                              borderColor: '#E2D9C8',
                              color: '#2D2A26'
                            }}
                          >
                            <Play className="w-2.5 h-2.5 fill-current" />
                            <span>Start focus</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {snoozedIds.length > 0 && (
                  <button
                    onClick={() => setSnoozedIds([])}
                    className="mt-2 px-1 text-[11px] font-bold text-[#6956C6] hover:underline flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>
                      Show {snoozedIds.length} hidden suggestion{snoozedIds.length > 1 ? 's' : ''}
                    </span>
                  </button>
                )}
              </div>
            </>
          )}

          {/* =================================================================
              TAB 2: QUEUE (SMART TASK RECOMMENDER & AI AUTO-TAGGER)
          ================================================================== */}
          {activeTab === 'queue' && (
            <>
              {/* Header & Simple AI Auto-Tagger Input */}
              <div
                className="rounded-3xl p-4 border"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#EDE6DB'
                }}
              >
                <h2 className="text-base font-extrabold text-[#2D2A26] flex items-center gap-1.5">
                  <span>✨ Mindful Task Queue</span>
                </h2>
                <p className="text-xs text-[#7A736B] mt-0.5 mb-3">
                  Add anything on your mind—ChronoLoad tags its cognitive effort and finds the gentlest time slot today.
                </p>

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newTaskInput}
                    onChange={(e) => setNewTaskInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handlePreviewNewTask()}
                    aria-label="New task"
                    maxLength={120}
                    placeholder="e.g., Read chapter 4, Reply to emails..."
                    className="flex-1 rounded-2xl px-3.5 py-2.5 text-xs border focus:outline-none"
                    style={{
                      backgroundColor: '#FAF6F0',
                      borderColor: '#E2D9C8',
                      color: '#2D2A26'
                    }}
                  />
                  <button
                    onClick={() => handlePreviewNewTask()}
                    className="px-3.5 py-2.5 rounded-2xl text-xs font-bold text-white shrink-0 transition"
                    style={{ backgroundColor: '#8474D4' }}
                  >
                    Auto-Tag
                  </button>
                </div>

                {/* Quick Sample Chips */}
                <div className="flex items-center gap-1.5 flex-wrap mt-2.5">
                  <span className="text-[10px] text-[#8C847A]">Try sample:</span>
                  {[
                    'Debug Python script',
                    'Read chapter 4 notes',
                    'Reply to lab emails'
                  ].map((sample) => (
                    <button
                      key={sample}
                      onClick={() => handlePreviewNewTask(sample)}
                      className="text-[10px] font-medium px-2.5 py-1 rounded-full border transition hover:opacity-80"
                      style={{
                        backgroundColor: '#FAF6F0',
                        borderColor: '#E6DEC8',
                        color: '#5C554E'
                      }}
                    >
                      + {sample}
                    </button>
                  ))}
                </div>

                {/* Cute AI Auto-Tagger Preview Card */}
                {draftTaskPreview && (() => {
                  const st = EFFORT_STYLES[draftTaskPreview.effortType];
                  return (
                    <div
                      className="mt-3 p-3.5 rounded-2xl border animate-fade-in"
                      style={{
                        backgroundColor: st.badgeBg,
                        borderColor: st.border
                      }}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span
                          className="text-[10px] font-extrabold uppercase tracking-wider"
                          style={{ color: st.badgeText }}
                        >
                          {draftTaskPreview.emoji}{' '}
                          {draftTaskPreview.effortType === draftTaskPreview.guessedEffort
                            ? 'Predicted effort'
                            : 'Your pick'}
                          : {draftTaskPreview.effortType}
                        </span>
                        <span className="text-[10px] font-semibold text-[#5C554E]">
                          ~{draftTaskPreview.durationMins} mins
                        </span>
                      </div>
                      <div className="text-xs font-bold text-[#2D2A26]">
                        {draftTaskPreview.title}
                      </div>
                      <div className="text-[11px] text-[#5C554E] mt-1">
                        Best window today:{' '}
                        <strong>
                          {formatWindow(
                            bestWindow(
                              waveData,
                              draftTaskPreview.effortType,
                              draftTaskPreview.durationMins,
                              matchShift[draftTaskPreview.effortType]
                            )
                          )}
                        </strong>
                      </div>

                      {/* V2: overrule the Auto-Tagger's guess */}
                      <div className="mt-2.5">
                        <div className="text-[10px] font-semibold text-[#5C554E] mb-1">
                          Not right? Change the effort type:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {Object.keys(EFFORT_DEFAULTS).map((type) => {
                            const on = draftTaskPreview.effortType === type;
                            const s = EFFORT_STYLES[type];
                            return (
                              <button
                                key={type}
                                onClick={() => changeDraftEffort(type)}
                                aria-pressed={on}
                                className="px-2.5 py-1 rounded-full text-[10px] font-bold border transition"
                                style={{
                                  backgroundColor: on ? s.accent : '#FFFFFF',
                                  borderColor: on ? s.accent : s.border,
                                  color: on ? '#FFFFFF' : s.badgeText
                                }}
                              >
                                {EFFORT_DEFAULTS[type].emoji} {type}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <button
                        onClick={handleAddDraftTask}
                        className="mt-2.5 w-full py-2 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1 shadow-sm"
                        style={{ backgroundColor: st.accent }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Save to My Queue</span>
                      </button>
                    </div>
                  );
                })()}
              </div>

              {/* Effort Category Filter Pills (V2: wrap, so nothing is cut off) */}
              <div className="flex flex-wrap items-center gap-1.5">
                {['All', 'Deep Flow', 'Steady Rhythm', 'Light & Cozy'].map((cat) => {
                  const active = effortFilter === cat;
                  return (
                    <button
                      key={cat}
                      onClick={() => setEffortFilter(cat)}
                      aria-pressed={active}
                      className="px-3 py-1.5 rounded-full text-xs font-bold border transition shrink-0"
                      style={{
                        backgroundColor: active ? '#2D2A26' : '#FFFFFF',
                        borderColor: active ? '#2D2A26' : '#E6DEC8',
                        color: active ? '#FAF6F0' : '#6E675F'
                      }}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {/* V2: say what the order means and what the buttons do */}
              <div className="flex items-center justify-between gap-2 px-1 -mt-1">
                <span className="text-[11px] text-[#7A736B]">
                  Sorted by Match % for {formatFriendlyTime(currentHour)}
                </span>
                <InfoDot label="What is Match %?" onClick={() => setSheet('match')} />
              </div>

              {/* Task Cards Sorted by Current Time Match */}
              <div className="space-y-2.5">
                {recommendedTasks
                  .filter(
                    (t) => effortFilter === 'All' || t.effortType === effortFilter
                  )
                  .map((task) => {
                    const st = EFFORT_STYLES[task.effortType];
                    return (
                      <div
                        key={task.id}
                        className="rounded-3xl p-3.5 border transition"
                        style={{
                          backgroundColor: '#FFFFFF',
                          borderColor: '#EDE6DB'
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span
                            className="text-[10px] font-bold px-2.5 py-0.5 rounded-full"
                            style={{
                              backgroundColor: st.badgeBg,
                              color: st.badgeText
                            }}
                          >
                            {task.emoji} {task.effortType}
                          </span>
                          <span
                            className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full"
                            style={{
                              backgroundColor:
                                task.matchScore >= 80 ? '#EBF5F0' : '#FAF6F0',
                              color: task.matchScore >= 80 ? '#3E6E57' : '#7A736B'
                            }}
                          >
                            {task.matchScore}% Match at {formatFriendlyTime(currentHour)}
                          </span>
                        </div>

                        <h4 className="text-xs font-bold text-[#2D2A26]">{task.title}</h4>
                        <p className="text-[11px] text-[#7A736B] mt-0.5">
                          {task.durationMins}m • Best 2 hours: {task.windowLabel}
                        </p>

                        {/* V2: finish or remove a task (both can be undone) */}
                        <div className="mt-2.5 pt-2.5 border-t border-[#F2ECE1] flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => completeTask(task)}
                              aria-label={`Mark "${task.title}" as done`}
                              className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border flex items-center gap-1 transition hover:bg-[#EBF5F0]"
                              style={{ borderColor: '#CBE5D8', color: '#497D63' }}
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Done</span>
                            </button>
                            <button
                              onClick={() => deleteTask(task)}
                              aria-label={`Delete "${task.title}"`}
                              className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border flex items-center gap-1 transition hover:bg-[#FDF0EC]"
                              style={{ borderColor: '#F7D6CC', color: '#C8684D' }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                          <button
                            onClick={() => startFocusSprint(task)}
                            title="Start a timed focus session for this task"
                            className="px-3.5 py-2 rounded-2xl text-xs font-bold text-white shrink-0 flex items-center gap-1.5 transition hover:opacity-90"
                            style={{ backgroundColor: st.accent }}
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>Start focus</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>

              {/* V2: finished tasks stay visible and can be restored */}
              {doneTasks.length > 0 && (
                <div
                  className="rounded-2xl p-3 border"
                  style={{ backgroundColor: '#FFFFFF', borderColor: '#EDE6DB' }}
                >
                  <button
                    onClick={() => setShowDone((v) => !v)}
                    aria-expanded={showDone}
                    className="w-full flex items-center justify-between text-xs font-bold text-[#5C554E]"
                  >
                    <span>✓ Done today ({doneTasks.length})</span>
                    <ChevronRight
                      className={`w-3.5 h-3.5 transition ${showDone ? 'rotate-90' : ''}`}
                    />
                  </button>
                  {showDone && (
                    <ul className="mt-2 space-y-1.5">
                      {doneTasks.map((t) => (
                        <li key={t.id} className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="line-through text-[#9A9288] truncate">
                            {t.emoji} {t.title}
                          </span>
                          <button
                            onClick={() =>
                              setTasks((prev) =>
                                prev.map((x) => (x.id === t.id ? { ...x, completed: false } : x))
                              )
                            }
                            className="font-bold text-[#6956C6] hover:underline shrink-0"
                          >
                            Restore
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </>
          )}

          {/* =================================================================
              TAB 3: TUNE (GENTLE "WHAT-IF" FORECAST CHECK-IN)
          ================================================================== */}
          {activeTab === 'tune' && (
            <>
              <div
                className="rounded-3xl p-4 border"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#EDE6DB'
                }}
              >
                <div className="flex items-center justify-between mb-1">
                  <h2 className="text-base font-extrabold text-[#2D2A26]">
                    🌱 Gentle Rhythm Check-In
                  </h2>
                  <button
                    onClick={() =>
                      tune(() => {
                        updateDay({ ...TYPICAL_DAY });
                      })
                    }
                    className="text-[11px] font-semibold text-[#7A736B] hover:text-[#2D2A26] flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>
                </div>
                <p className="text-xs text-[#7A736B] mb-3">
                  Change your sleep and schedule. The wave below updates instantly.
                </p>

                {/* V2: the wave itself, right here, compared with a typical day.
                    V1 only changed it on the Rhythm tab, so changes felt invisible. */}
                <div
                  key={`wave-${tunePing}`}
                  className={`rounded-2xl p-2.5 border mb-3 ${tunePing ? 'animate-flash' : ''}`}
                  style={{
                    backgroundColor: '#FAF6F0',
                    borderColor: '#E6DEC8'
                  }}
                >
                  <div className="flex items-center justify-between px-1 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#7A736B]">
                      Your energy wave today
                    </span>
                    <span className="flex items-center gap-2.5 text-[9px] font-semibold text-[#8C847A]">
                      <span className="flex items-center gap-1">
                        <span
                          className="inline-block w-3 h-[3px] rounded"
                          style={{ backgroundColor: brainAura.accent }}
                        />
                        You
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="inline-block w-3 border-t-2 border-dashed border-[#B9AFA3]" />
                        Typical day
                      </span>
                    </span>
                  </div>
                  <EnergyWaveSvg
                    id="tune"
                    data={waveData}
                    baseline={baselineWave}
                    accent={brainAura.accent}
                    softBg={brainAura.softBg}
                    markerHour={currentHour}
                    markerClarity={currentPrediction.clarity}
                    className="w-full h-24"
                  />
                </div>

                {/* Live Forecast Summary Card */}
                <div
                  key={`summary-${tunePing}`}
                  className={`rounded-2xl p-3 border mb-4 ${tunePing ? 'animate-flash' : ''}`}
                  style={{
                    backgroundColor: '#FAF6F0',
                    borderColor: '#E6DEC8'
                  }}
                >
                  <div className="grid grid-cols-2 gap-2.5">
                    <div
                      className="rounded-2xl p-2.5 border"
                      style={{
                        backgroundColor: '#F1EEFC',
                        borderColor: '#DCD4F7'
                      }}
                    >
                      <div className="text-[10px] font-bold text-[#6956C6] uppercase">
                        🔮 Sharpest hours
                      </div>
                      <div className="text-xs font-extrabold text-[#2D2A26] mt-0.5">
                        {forecastSummary.peakWindow}
                      </div>
                      <div className="text-[10px] text-[#6956C6] mt-0.5">
                        Up to {forecastSummary.peakClarity}% clarity
                      </div>
                    </div>

                    <div
                      className="rounded-2xl p-2.5 border"
                      style={{
                        backgroundColor: '#FDF0EC',
                        borderColor: '#F7D6CC'
                      }}
                    >
                      <div className="text-[10px] font-bold text-[#C8684D] uppercase">
                        🍵 Best Recharge Break
                      </div>
                      <div className="text-xs font-extrabold text-[#2D2A26] mt-0.5">
                        {forecastSummary.rechargeWindow}
                      </div>
                      <div className="text-[10px] text-[#C8684D] mt-0.5">
                        Switch to cozy tasks
                      </div>
                    </div>
                  </div>
                </div>

                {/* V2: 0. Rhythm type (chronotype), also asked in the welcome tour */}
                <div
                  className="rounded-2xl p-3.5 border mb-3"
                  style={{
                    backgroundColor: '#FAF6F0',
                    borderColor: '#EDE6DB'
                  }}
                >
                  <div className="text-xs font-bold text-[#2D2A26] mb-2">
                    ⏰ When do you feel sharpest?
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {CHRONOTYPES.map((ct) => {
                      const active = chronotype === ct.id;
                      return (
                        <button
                          key={ct.id}
                          onClick={() => tune(() => setChronotype(ct.id))}
                          aria-pressed={active}
                          className="p-2 rounded-2xl border text-center transition"
                          style={{
                            backgroundColor: active ? '#F1EEFC' : '#FFFFFF',
                            borderColor: active ? '#8474D4' : '#E6DEC8',
                            color: active ? '#5E4BB5' : '#6E675F'
                          }}
                        >
                          <div className="text-base">{ct.icon}</div>
                          <div className="text-[11px] font-bold mt-0.5">{ct.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 1. Sleep Last Night Stepper & Quality */}
                <div
                  className="rounded-2xl p-3.5 border mb-3"
                  style={{
                    backgroundColor: '#FAF6F0',
                    borderColor: '#EDE6DB'
                  }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#2D2A26]">
                      🌙 Sleep Last Night
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() =>
                          tune(() =>
                            setSleepHours((h) => Math.max(SLEEP_MIN, Number((h - 0.5).toFixed(1))))
                          )
                        }
                        disabled={sleepHours <= SLEEP_MIN}
                        aria-label="Less sleep"
                        className="w-7 h-7 rounded-full border font-bold text-sm flex items-center justify-center bg-white disabled:opacity-40"
                        style={{ borderColor: '#E2D9C8' }}
                      >
                        –
                      </button>
                      <span className="text-sm font-extrabold text-[#2D2A26] w-14 text-center">
                        {sleepHours.toFixed(1)}h
                      </span>
                      <button
                        onClick={() =>
                          tune(() =>
                            setSleepHours((h) => Math.min(SLEEP_MAX, Number((h + 0.5).toFixed(1))))
                          )
                        }
                        disabled={sleepHours >= SLEEP_MAX}
                        aria-label="More sleep"
                        className="w-7 h-7 rounded-full border font-bold text-sm flex items-center justify-center bg-white disabled:opacity-40"
                        style={{ borderColor: '#E2D9C8' }}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {sleepHours < 5 && (
                    <p className="text-[11px] text-[#B8563B] mb-1">
                      Short night: the model expects lower clarity, especially in the afternoon.
                    </p>
                  )}

                  <div className="grid grid-cols-3 gap-1.5 mt-2.5">
                    {['Restless', 'Okay', 'Restorative'].map((q) => {
                      const active = sleepQuality === q;
                      return (
                        <button
                          key={q}
                          onClick={() => tune(() => updateDay({ sleepQuality: q }))}
                          aria-pressed={active}
                          className="py-1.5 rounded-xl text-xs font-bold border transition"
                          style={{
                            backgroundColor: active ? '#F1EEFC' : '#FFFFFF',
                            borderColor: active ? '#8474D4' : '#E6DEC8',
                            color: active ? '#5E4BB5' : '#6E675F'
                          }}
                        >
                          {q}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Today's Social & Schedule Load */}
                <div
                  className="rounded-2xl p-3.5 border"
                  style={{
                    backgroundColor: '#FAF6F0',
                    borderColor: '#EDE6DB'
                  }}
                >
                  <div className="text-xs font-bold text-[#2D2A26] mb-2">
                    🗓️ Today’s Schedule & Social Load
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'Light Day', icon: '🌤️' },
                      { id: 'Moderate', icon: '🌿' },
                      { id: 'Back-to-Back', icon: '⚡' }
                    ].map((item) => {
                      const active = dayLoad === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => tune(() => updateDay({ dayLoad: item.id }))}
                          aria-pressed={active}
                          className="p-2.5 rounded-2xl border text-center transition"
                          style={{
                            backgroundColor: active ? '#EBF5F0' : '#FFFFFF',
                            borderColor: active ? '#689F84' : '#E6DEC8',
                            color: active ? '#3E6E57' : '#6E675F'
                          }}
                        >
                          <div className="text-base">{item.icon}</div>
                          <div className="text-[11px] font-bold mt-0.5">{item.id}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* =================================================================
              TAB 4: FOCUS (MINDFUL SPRINT & 1-TAP AI CALIBRATION)
          ================================================================== */}
          {activeTab === 'focus' && !activeTask && (
            <div
              className="rounded-3xl p-6 border text-center text-xs text-[#5C554E]"
              style={{ backgroundColor: '#FFFFFF', borderColor: '#EDE6DB' }}
            >
              🎉 No tasks left to focus on.{' '}
              <button
                onClick={() => setActiveTab('queue')}
                className="font-bold text-[#6956C6] hover:underline"
              >
                Add a task in Queue
              </button>
            </div>
          )}
          {activeTab === 'focus' && activeTask && (
            <>
              <div
                className="rounded-3xl p-5 border text-center relative"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#EDE6DB'
                }}
              >
                <span
                  className="inline-block text-[11px] font-bold px-3 py-1 rounded-full mb-2"
                  style={{
                    backgroundColor: EFFORT_STYLES[activeTask.effortType].badgeBg,
                    color: EFFORT_STYLES[activeTask.effortType].badgeText
                  }}
                >
                  {activeTask.emoji} {activeTask.effortType} • {activeTask.durationMins}m Session
                </span>

                <h2 className="text-base font-extrabold text-[#2D2A26] px-2 leading-snug">
                  {activeTask.title}
                </h2>

                {/* Breathing Mindful Progress Circle */}
                <div className="my-6 flex flex-col items-center justify-center">
                  <div
                    className="w-48 h-48 rounded-full flex flex-col items-center justify-center relative border-8 transition-all duration-500"
                    style={{
                      backgroundColor: '#FAF6F0',
                      borderColor: EFFORT_STYLES[activeTask.effortType].badgeBg
                    }}
                  >
                    <MindfulOrbCharacter
                      moodType={brainAura.moodType}
                      accentColor={EFFORT_STYLES[activeTask.effortType].accent}
                      softColor={EFFORT_STYLES[activeTask.effortType].badgeBg}
                    />
                    <div className="text-3xl font-extrabold text-[#2D2A26] tracking-tight mt-2 font-mono">
                      {formatTimerMMSS(elapsedSecs)}
                    </div>
                    <div className="text-[11px] font-medium text-[#7A736B]">
                      {isRunning
                        ? `of ${formatTimerMMSS(goalSecs)}`
                        : elapsedSecs === 0
                          ? 'Ready when you are'
                          : `Paused, of ${formatTimerMMSS(goalSecs)}`}
                    </div>
                  </div>

                  {/* Play / Pause / +5m Controls
                      (V1 said "Resume" even before a session had started) */}
                  <div className="flex items-center gap-2.5 mt-5">
                    <button
                      onClick={() => {
                        ambient.unlock();
                        if (sprint) setIsRunning((r) => !r);
                        else beginSession(activeTask);
                      }}
                      className="px-5 py-2.5 rounded-2xl text-xs font-bold text-white flex items-center gap-1.5 shadow-sm transition"
                      style={{
                        backgroundColor: EFFORT_STYLES[activeTask.effortType].accent
                      }}
                    >
                      {isRunning ? (
                        <>
                          <Pause className="w-3.5 h-3.5 fill-current" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>{elapsedSecs === 0 ? 'Start' : 'Resume'}</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => {
                        setExtraMins((m) => m + 5);
                        setShowReflectionSheet(false);
                        notify(`Session is now ${activeTask.durationMins + extraMins + 5} minutes`);
                      }}
                      title="Make this session 5 minutes longer"
                      className="px-3.5 py-2.5 rounded-2xl text-xs font-bold border transition"
                      style={{
                        backgroundColor: '#FAF6F0',
                        borderColor: '#E2D9C8',
                        color: '#5C554E'
                      }}
                    >
                      +5m
                    </button>
                  </div>
                </div>

                {/* Calming Ambient Soundscape Pills
                    (V2: real sound, generated live, that follows the timer) */}
                <div className="pt-3 border-t border-[#F0E9DF] mb-4">
                  <div className="flex items-center justify-center gap-2 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8C847A]">
                      Mindful Soundscape
                    </span>
                    <button
                      onClick={() => {
                        ambient.unlock();
                        setMuted((m) => !m);
                      }}
                      aria-label={muted ? 'Unmute sound' : 'Mute sound'}
                      aria-pressed={muted}
                      className="w-6 h-6 rounded-full flex items-center justify-center border transition hover:opacity-80"
                      style={{ borderColor: '#E6DEC8', color: muted ? '#B8563B' : '#6956C6' }}
                    >
                      {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <p className="text-[10px] text-[#8C847A] mb-2" aria-live="polite">
                    {ambientSound === 'Quiet'
                      ? 'No sound during this session.'
                      : muted
                        ? 'Muted. Tap the speaker to hear it.'
                        : soundOn
                          ? '🔊 Playing now. Sound follows the timer.'
                          : elapsedSecs === 0
                            ? 'Plays while the timer runs. Press Start.'
                            : 'Paused. Sound comes back when you resume.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {[
                      { id: 'Rain', label: '🌧️ Soft Rain' },
                      { id: 'Brown Noise', label: '🌊 Warm Waves' },
                      { id: 'Quiet', label: '🤫 Quiet' }
                    ].map((s) => {
                      const active = ambientSound === s.id;
                      return (
                        <button
                          key={s.id}
                          onClick={() => {
                            ambient.unlock();
                            setAmbientSound(s.id);
                          }}
                          aria-pressed={active}
                          className="px-2.5 py-1.5 rounded-full text-xs font-semibold border transition whitespace-nowrap"
                          style={{
                            backgroundColor: active ? '#F1EEFC' : '#FAF6F0',
                            borderColor: active ? '#8474D4' : '#E6DEC8',
                            color: active ? '#5E4BB5' : '#6E675F'
                          }}
                        >
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Complete Session & Calibrate AI Button */}
                <button
                  onClick={() => {
                    setIsRunning(false);
                    setShowReflectionSheet(true);
                  }}
                  disabled={!sprint}
                  className="w-full py-3 rounded-2xl text-xs font-extrabold text-white flex items-center justify-center gap-1.5 shadow-sm transition hover:opacity-95 disabled:opacity-50"
                  style={{ backgroundColor: '#689F84' }}
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>{sprint ? 'Complete Session & Reflect' : 'Start the timer first'}</span>
                </button>
              </div>

              {/* 1-TAP PSYCHOLOGY REFLECTION SHEET */}
              {showReflectionSheet && (
                <div
                  className="rounded-3xl p-4 border animate-fade-in"
                  style={{
                    backgroundColor: '#F1EEFC',
                    borderColor: '#8474D4'
                  }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-extrabold text-[#5E4BB5]">
                      ✨ 1-Tap Brain Check-In
                    </span>
                    <button
                      onClick={() => setShowReflectionSheet(false)}
                      className="text-[#7A736B]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#3D3833] mb-3">
                    How did this task feel on your brain? Your answer changes how ChronoLoad ranks this kind of task for you.
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { emoji: '🌊', label: 'Effortless Flow', sub: 'Felt energized' },
                      { emoji: '🌱', label: 'Just Right', sub: 'Matched my pace' },
                      { emoji: '☁️', label: 'A Bit Draining', sub: 'Needed more rest' }
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        onClick={() => handleReflectionChoice(opt.label)}
                        className="p-2.5 rounded-2xl bg-white border border-[#DCD4F7] hover:border-[#8474D4] text-center transition shadow-sm"
                      >
                        <div className="text-lg">{opt.emoji}</div>
                        <div className="text-[11px] font-bold text-[#2D2A26] mt-0.5">
                          {opt.label}
                        </div>
                        <div className="text-[9px] text-[#7A736B]">{opt.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Gentle Personalization Badge */}
              <div
                className="rounded-2xl p-3 border flex items-center justify-between gap-2 text-xs"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#EDE6DB'
                }}
              >
                <span className="text-[#6E675F]">
                  {checkinCount ? (
                    <>
                      🧠 Learned from{' '}
                      <strong>
                        {checkinCount} check-in{checkinCount === 1 ? '' : 's'}
                      </strong>
                    </>
                  ) : (
                    '🧠 No check-ins yet'
                  )}
                </span>
                <span className="flex items-center gap-0.5 whitespace-nowrap shrink-0">
                  <span className="font-extrabold text-[#689F84]">
                    {fitScore === null ? 'Personal Fit: –' : `${fitScore}% Personal Fit`}
                  </span>
                  <InfoDot label="What is Personal Fit?" onClick={() => setSheet('fit')} />
                </span>
              </div>
            </>
          )}
        </div>

        {/* ===================================================================
            CLEAN 4-TAB MINDFUL BOTTOM NAVIGATION BAR
        ==================================================================== */}
        <div
          className="px-4 py-2.5 border-t grid grid-cols-4 gap-1.5"
          style={{
            backgroundColor: '#FFFFFF',
            borderColor: '#EDE6DB'
          }}
        >
          {[
            { id: 'rhythm', label: 'Rhythm', icon: Compass },
            { id: 'queue', label: 'Queue', icon: ListChecks },
            { id: 'tune', label: 'Tune', icon: Sliders },
            { id: 'focus', label: 'Focus', icon: Timer }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="flex flex-col items-center justify-center py-1.5 rounded-2xl transition"
                style={{
                  backgroundColor: active ? '#F1EEFC' : 'transparent',
                  color: active ? '#6956C6' : '#8C847A'
                }}
              >
                <Icon className="w-4 h-4 stroke-[2.2]" />
                <span className="text-[10px] font-bold mt-1">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* =================================================================
            V2 EXPLANATION SHEETS ("ⓘ" and Help)
            Feedback: "I'd like to understand where the percentages come from;
            About explains the idea but not these details."
        ================================================================== */}
        {sheet && (
          <div
            className="absolute inset-0 bg-black/30 z-50 flex items-end sm:items-center justify-center sm:p-5 animate-fade-in"
            onClick={() => setSheet(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="sheet-title"
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-xs max-h-[85%] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 border shadow-xl"
              style={{
                backgroundColor: '#FAF6F0',
                borderColor: '#E2D9C8'
              }}
            >
              <div className="flex items-center justify-between mb-2">
                <h3 id="sheet-title" className="text-sm font-extrabold text-[#2D2A26]">
                  {sheet === 'about' && '🌿 How ChronoLoad works'}
                  {sheet === 'clarity' && '🧠 How Clarity % is calculated'}
                  {sheet === 'match' && '🎯 How Brain Match % is calculated'}
                  {sheet === 'fit' && '🌱 What Personal Fit % means'}
                </h3>
                <button
                  onClick={() => setSheet(null)}
                  aria-label="Close"
                  className="text-[#7A736B]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {sheet === 'about' && (
                <>
                  <ul className="space-y-2 text-xs text-[#5C554E] leading-relaxed">
                    <li>
                      <strong>1. Energy wave:</strong> predicts how clear your mind is from
                      morning to night, from your rhythm type, sleep and schedule.
                    </li>
                    <li>
                      <strong>2. Brain Match:</strong> ranks your tasks for the time you pick.
                      Hard <em>Deep Flow</em> work goes to your peak, <em>Light &amp; Cozy</em>{' '}
                      tasks to your dip. Don’t like a pick? Tap <strong>Not now</strong>.
                    </li>
                    <li>
                      <strong>3. Focus + check-in:</strong> <strong>Start focus</strong> opens a
                      timer with ambient sound. Afterwards, one tap tells ChronoLoad how the
                      task felt.
                    </li>
                  </ul>

                  <div
                    className="mt-3 rounded-2xl p-3 border text-xs leading-relaxed text-[#5C554E]"
                    style={{ backgroundColor: '#FFFFFF', borderColor: '#EDE6DB' }}
                  >
                    <div className="font-bold text-[#2D2A26] mb-1">What data does it use?</div>
                    Only what you enter here: the time you pick, your sleep, schedule, boosts,
                    rhythm type, tasks and check-ins. No sensors, no calendar, no account. It
                    stays in this browser and nothing is sent anywhere.
                    <div className="font-bold text-[#2D2A26] mt-2 mb-1">Where do predictions come from?</div>
                    A small neural network (Clarity) and a decision tree (Brain Match) that run on your
                    device. They were trained on{' '}
                    <strong>synthetic (simulated) data</strong>: {TRAINED_ON.people} made-up people
                    with {TRAINED_ON.checkins.toLocaleString('en-US')} clarity ratings and{' '}
                    {TRAINED_ON.sessions.toLocaleString('en-US')} focus sessions. They have not been
                    tested on real people.
                    <div className="font-bold text-[#2D2A26] mt-2 mb-1">Your check-ins ({checkinCount})</div>
                    {checkinCount ? (
                      <div className="flex flex-wrap gap-x-3 gap-y-1 font-bold text-[#5E4BB5]">
                        {clarityLog.length > 0 && (
                          <button onClick={() => downloadCsv('clarity')} className="hover:underline">
                            Download clarity CSV
                          </button>
                        )}
                        {sessionLog.length > 0 && (
                          <button onClick={() => downloadCsv('sessions')} className="hover:underline">
                            Download sessions CSV
                          </button>
                        )}
                        <button onClick={clearCheckins} className="text-[#C8684D] hover:underline">
                          Delete them
                        </button>
                      </div>
                    ) : (
                      'None yet. On Rhythm, tap “Tell ChronoLoad” under the summary, or finish a focus session.'
                    )}
                  </div>

                  <div className="mt-3 space-y-1.5">
                    {[
                      { id: 'clarity', label: 'How is Clarity % calculated?' },
                      { id: 'match', label: 'How is Brain Match % calculated?' },
                      { id: 'fit', label: 'What is Personal Fit %?' }
                    ].map((l) => (
                      <button
                        key={l.id}
                        onClick={() => setSheet(l.id)}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-bold text-[#5E4BB5] bg-white hover:bg-[#F1EEFC] transition"
                        style={{ borderColor: '#DCD4F7' }}
                      >
                        <span>{l.label}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 flex gap-2">
                    <button
                      onClick={() => {
                        setSheet(null);
                        setTourStep(0);
                      }}
                      className="flex-1 py-2.5 rounded-2xl text-xs font-bold border bg-white"
                      style={{ borderColor: '#E2D9C8', color: '#5C554E' }}
                    >
                      Replay intro
                    </button>
                    <button
                      onClick={() => setSheet(null)}
                      className="flex-1 py-2.5 rounded-2xl text-xs font-bold text-white"
                      style={{ backgroundColor: '#8474D4' }}
                    >
                      Got it
                    </button>
                  </div>
                </>
              )}

              {sheet === 'clarity' && (
                <>
                  <p className="text-xs text-[#5C554E] leading-relaxed mb-3">
                    Clarity is a prediction of how sharp your mind is at{' '}
                    <strong>{formatFriendlyTime(currentHour)}</strong>, made by a trained neural
                    network. Compared with a typical day, your inputs change it like this:
                  </p>
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-[#EDE6DB]">
                      {[
                        {
                          k: `Typical day at this hour (${chronoInfo.label.toLowerCase()})`,
                          v: `${clarityRows.typical}`
                        },
                        { k: `Sleep: ${sleepHours.toFixed(1)}h vs 7.5h`, v: fmtSigned(clarityRows.sleep) },
                        { k: `Sleep quality: ${sleepQuality}`, v: fmtSigned(clarityRows.quality) },
                        { k: `Schedule: ${dayLoad}`, v: fmtSigned(clarityRows.load) },
                        { k: 'Boosts (matcha, walk, nap)', v: fmtSigned(clarityRows.boosts) },
                        {
                          k: `You vs the average person (${clarityLog.length} check-in${clarityLog.length === 1 ? '' : 's'})`,
                          v: fmtSigned(clarityRows.personal)
                        }
                      ].map((r) => (
                        <tr key={r.k}>
                          <td className="py-1.5 pr-2 text-[#5C554E]">{r.k}</td>
                          <td className="py-1.5 text-right font-bold text-[#2D2A26] tabular-nums">
                            {r.v}
                          </td>
                        </tr>
                      ))}
                      <tr>
                        <td className="py-1.5 pr-2 font-extrabold text-[#2D2A26]">= Clarity</td>
                        <td className="py-1.5 text-right font-extrabold text-[#6956C6] tabular-nums">
                          {currentPrediction.clarity}%
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <p className="text-[10px] text-[#8C847A] mt-2 leading-relaxed">
                    {clarityRows.capped
                      ? `The parts add up to ${clarityRows.total}, so it is capped: Clarity always stays between 0% and 100%. `
                      : 'Parts are rounded. '}
                    Typical day: 7.5h restorative sleep, moderate schedule, no boosts. Each part is
                    the average change that input makes in the model (its Shapley value). On
                    simulated people the model had never seen, it was off by about{' '}
                    {TEST_MAE} points on average. It is an estimate, not a measurement.
                  </p>
                </>
              )}

              {sheet === 'match' && (
                <>
                  <p className="text-xs text-[#5C554E] leading-relaxed mb-3">
                    A trained decision tree asks a few yes/no questions about your clarity{' '}
                    <em>now</em>, the effort type and the length, and finds similar sessions. Brain
                    Match is the average of how they felt, weighted by the value of each outcome.
                  </p>
                  {matchExample ? (
                    <>
                      <div className="text-[11px] font-bold text-[#2D2A26] mb-1">
                        Example: “{matchExample.title}”
                      </div>
                      <table className="w-full text-xs">
                        <tbody className="divide-y divide-[#EDE6DB]">
                          {[
                            { k: 'Your clarity now', v: `${currentPrediction.clarity}%` },
                            { k: 'Task', v: `${matchExample.effortType}, ${matchExample.durationMins}m` },
                            ...matchExample.chances
                              .map((p, i) => ({
                                k: `Chance of “${OUTCOMES[i]}” (worth ${outcomeValue(OUTCOMES[i])})`,
                                v: `${Math.round(p * 100)}%`
                              }))
                              .reverse(),
                            {
                              k: `You vs the average person (${sessionLog.filter((x) => x.effort === matchExample.effortType).length} sessions like this)`,
                              v: fmtSigned(Math.round(matchExample.personal))
                            }
                          ].map((r) => (
                            <tr key={r.k}>
                              <td className="py-1.5 pr-2 text-[#5C554E]">{r.k}</td>
                              <td className="py-1.5 text-right font-bold text-[#2D2A26] tabular-nums">
                                {r.v}
                              </td>
                            </tr>
                          ))}
                          <tr>
                            <td className="py-1.5 pr-2 font-extrabold text-[#2D2A26]">
                              = Brain Match
                            </td>
                            <td className="py-1.5 text-right font-extrabold text-[#3E6E57] tabular-nums">
                              {matchExample.matchScore}%
                            </td>
                          </tr>
                        </tbody>
                      </table>
                      <p className="text-[10px] text-[#8C847A] mt-2 leading-relaxed">
                        <strong>Similar sessions:</strong> {matchBranch.text}. {matchBranch.sessions}{' '}
                        simulated training sessions ended up in this branch of the tree.
                      </p>
                      <p className="text-[10px] text-[#8C847A] mt-1.5 leading-relaxed">
                        Even a perfect moment rarely passes 75%, because the model is never sure
                        a session will turn into effortless flow. What matters is which task scores
                        highest right now. The value of each outcome (100, 60, 0) is our choice.
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-[#8C847A]">Add a task in Queue to see an example.</p>
                  )}
                </>
              )}

              {sheet === 'fit' && (
                <div className="space-y-2 text-xs text-[#5C554E] leading-relaxed">
                  <p>
                    Personal Fit shows how close ChronoLoad’s Clarity predictions were to what you
                    said you felt. 100% means it guessed every rating exactly.
                  </p>
                  <p>
                    {fitScore === null ? (
                      <>
                        You have no clarity check-ins yet. On <strong>Rhythm</strong>, tap{' '}
                        <strong>Tell ChronoLoad</strong> to add one.
                      </>
                    ) : (
                      <>
                        Over {clarityLog.length} clarity check-in{clarityLog.length === 1 ? '' : 's'},
                        predictions missed by {100 - fitScore} points on average, so your fit is{' '}
                        <strong>{fitScore}%</strong>. Each rating is compared with the prediction
                        made <em>before</em> the app learned from it.
                      </>
                    )}
                  </p>
                  <p>
                    <strong>How it learns:</strong> clarity check-ins move your whole wave up or
                    down. Focus check-ins raise or lower one kind of task in your ranking. The first
                    few count only partly, so one odd day does not change everything.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* =================================================================
            V2 WELCOME TOUR (first visit; replay from Help)
            Feedback: "too much information at first and no guidance; maybe a
            welcome and a few questions about me".
        ================================================================== */}
        {tourStep !== null && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Welcome to ChronoLoad"
            className="absolute inset-0 z-[60] flex flex-col px-6 pt-8 pb-6 animate-fade-in"
            style={{ backgroundColor: '#FAF6F0' }}
          >
            {/* Progress dots + Skip */}
            <div className="flex items-center justify-between">
              <div className="flex gap-1.5" aria-label={`Step ${tourStep + 1} of 4`}>
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className="h-1.5 rounded-full transition-all"
                    style={{
                      width: i === tourStep ? 22 : 8,
                      backgroundColor: i <= tourStep ? '#8474D4' : '#E2D9C8'
                    }}
                  />
                ))}
              </div>
              <button
                onClick={finishTour}
                className="text-xs font-bold text-[#8C847A] hover:text-[#2D2A26]"
              >
                Skip
              </button>
            </div>

            <div className="flex-1 flex flex-col justify-center overflow-y-auto py-4">
              {tourStep === 0 && (
                <div className="text-center">
                  <div className="flex justify-center mb-4">
                    <div
                      className="w-32 h-32 rounded-full flex items-center justify-center border-8"
                      style={{ backgroundColor: '#FFFFFF', borderColor: '#F1EEFC' }}
                    >
                      <MindfulOrbCharacter moodType="peak" accentColor="#8474D4" softColor="#F1EEFC" />
                    </div>
                  </div>
                  <h2 className="text-xl font-extrabold text-[#2D2A26]">Welcome to ChronoLoad</h2>
                  <p className="text-sm text-[#5C554E] mt-2 leading-relaxed">
                    It predicts how clear your mind will be through the day and tells you which
                    task fits <strong>right now</strong>: hard thinking at your peak, light tasks
                    in your dip.
                  </p>
                  <p className="text-xs text-[#8C847A] mt-3">
                    Two quick questions so it fits you. Takes 30 seconds.
                  </p>
                </div>
              )}

              {tourStep === 1 && (
                <div>
                  <h2 className="text-lg font-extrabold text-[#2D2A26]">Two quick questions</h2>
                  <p className="text-xs text-[#7A736B] mt-1 mb-4">
                    You can change both later in <strong>Tune</strong>.
                  </p>

                  <div className="text-xs font-bold text-[#2D2A26] mb-2">
                    1. When do you usually feel sharpest?
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 mb-5">
                    {CHRONOTYPES.map((ct) => {
                      const active = chronotype === ct.id;
                      return (
                        <button
                          key={ct.id}
                          onClick={() => setChronotype(ct.id)}
                          aria-pressed={active}
                          className="p-2.5 rounded-2xl border text-center transition"
                          style={{
                            backgroundColor: active ? '#F1EEFC' : '#FFFFFF',
                            borderColor: active ? '#8474D4' : '#E6DEC8',
                            color: active ? '#5E4BB5' : '#6E675F'
                          }}
                        >
                          <div className="text-xl">{ct.icon}</div>
                          <div className="text-[11px] font-bold mt-1">{ct.label}</div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="text-xs font-bold text-[#2D2A26] mb-2">
                    2. How long did you sleep last night?
                  </div>
                  <div className="flex items-center justify-center gap-4">
                    <button
                      onClick={() =>
                        setSleepHours((h) => Math.max(SLEEP_MIN, Number((h - 0.5).toFixed(1))))
                      }
                      disabled={sleepHours <= SLEEP_MIN}
                      aria-label="Less sleep"
                      className="w-10 h-10 rounded-full border font-bold text-lg bg-white disabled:opacity-40"
                      style={{ borderColor: '#E2D9C8' }}
                    >
                      –
                    </button>
                    <span className="text-2xl font-extrabold text-[#2D2A26] w-20 text-center">
                      {sleepHours.toFixed(1)}h
                    </span>
                    <button
                      onClick={() =>
                        setSleepHours((h) => Math.min(SLEEP_MAX, Number((h + 0.5).toFixed(1))))
                      }
                      disabled={sleepHours >= SLEEP_MAX}
                      aria-label="More sleep"
                      className="w-10 h-10 rounded-full border font-bold text-lg bg-white disabled:opacity-40"
                      style={{ borderColor: '#E2D9C8' }}
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              {tourStep === 2 && (
                <div>
                  <h2 className="text-lg font-extrabold text-[#2D2A26] mb-3">The 4 tabs</h2>
                  <ul className="space-y-2.5">
                    {[
                      { icon: Compass, name: 'Rhythm', text: 'Your energy wave and the best task for right now.' },
                      { icon: ListChecks, name: 'Queue', text: 'All your tasks. Add, finish or delete them.' },
                      { icon: Sliders, name: 'Tune', text: 'Sleep, schedule, rhythm type. See the wave change.' },
                      { icon: Timer, name: 'Focus', text: 'A timer with ambient sound, then a 1-tap check-in.' }
                    ].map((t) => {
                      const Icon = t.icon;
                      return (
                        <li
                          key={t.name}
                          className="flex items-start gap-3 rounded-2xl p-3 border bg-white"
                          style={{ borderColor: '#EDE6DB' }}
                        >
                          <span
                            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                            style={{ backgroundColor: '#F1EEFC', color: '#6956C6' }}
                          >
                            <Icon className="w-4 h-4" />
                          </span>
                          <span className="text-xs text-[#5C554E] leading-relaxed">
                            <strong className="text-[#2D2A26]">{t.name}:</strong> {t.text}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {tourStep === 3 && (
                <div>
                  <h2 className="text-lg font-extrabold text-[#2D2A26] mb-3">Reading the numbers</h2>
                  <ul className="space-y-2 text-xs text-[#5C554E] leading-relaxed">
                    <li>
                      <strong className="text-[#2D2A26]">Clarity %</strong>: how sharp your mind
                      is predicted to be at the time you pick.
                    </li>
                    <li>
                      <strong className="text-[#2D2A26]">Brain Match %</strong>: how well a task
                      fits that clarity.
                    </li>
                    <li>
                      <strong className="text-[#2D2A26]">Personal Fit %</strong>: how close the
                      predictions were to what you said you felt.
                    </li>
                  </ul>
                  <div
                    className="mt-3 rounded-2xl p-3 border text-xs text-[#5C554E] leading-relaxed flex items-start gap-2"
                    style={{ backgroundColor: '#FFFFFF', borderColor: '#DCD4F7' }}
                  >
                    <Info className="w-4 h-4 text-[#6956C6] shrink-0 mt-0.5" />
                    <span>
                      Tap <strong>ⓘ</strong> next to any number to see exactly how it is
                      calculated, or <strong>Help</strong> at the top any time.
                    </span>
                  </div>
                  <p className="mt-3 text-xs font-bold text-[#2D2A26]">
                    👉 Try this first: drag the time slider on Rhythm and watch the suggested
                    task change.
                  </p>
                </div>
              )}
            </div>

            {/* Back / Next */}
            <div className="flex gap-2">
              {tourStep > 0 && (
                <button
                  onClick={() => setTourStep((s) => s - 1)}
                  className="px-5 py-3 rounded-2xl text-sm font-bold border bg-white"
                  style={{ borderColor: '#E2D9C8', color: '#5C554E' }}
                >
                  Back
                </button>
              )}
              <button
                onClick={() => (tourStep < 3 ? setTourStep((s) => s + 1) : finishTour())}
                className="flex-1 py-3 rounded-2xl text-sm font-extrabold text-white shadow-sm"
                style={{ backgroundColor: '#8474D4' }}
              >
                {tourStep === 0 ? 'Let’s start' : tourStep < 3 ? 'Next' : 'Start using ChronoLoad'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
