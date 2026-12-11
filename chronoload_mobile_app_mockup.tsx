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
    idealClarity: 90,
    bestTrait: 'analytical',
    window: [9, 11.5], // best time window in decimal hours (shifted by chronotype)
    completed: false
  },
  {
    id: 't2',
    title: 'Debug Gradient Boosting Feature Pipeline',
    effortType: 'Deep Flow',
    emoji: '🧩',
    durationMins: 50,
    idealClarity: 86,
    bestTrait: 'analytical',
    window: [9.5, 12],
    completed: false
  },
  {
    id: 't3',
    title: 'Sketch App Wireframes & User Journey',
    effortType: 'Steady Rhythm',
    emoji: '🌿',
    durationMins: 35,
    idealClarity: 74,
    bestTrait: 'creative',
    window: [17, 19.5],
    completed: false
  },
  {
    id: 't4',
    title: 'Summarize 3 Psychology Research Papers',
    effortType: 'Steady Rhythm',
    emoji: '📖',
    durationMins: 30,
    idealClarity: 70,
    bestTrait: 'creative',
    window: [16.5, 19],
    completed: false
  },
  {
    id: 't5',
    title: 'Reply to Lab Group & Confirm Meeting',
    effortType: 'Light & Cozy',
    emoji: '🍵',
    durationMins: 15,
    idealClarity: 38,
    bestTrait: 'gentle',
    window: [14, 16],
    completed: false
  },
  {
    id: 't6',
    title: 'Tidy Dataset Labels & Export CSVs',
    effortType: 'Light & Cozy',
    emoji: '🧺',
    durationMins: 20,
    idealClarity: 42,
    bestTrait: 'gentle',
    window: [13.5, 15.5],
    completed: false
  },
  {
    id: 't7',
    title: 'Organize Notion Reading List & Tags',
    effortType: 'Light & Cozy',
    emoji: '✨',
    durationMins: 15,
    idealClarity: 30,
    bestTrait: 'gentle',
    window: [20.5, 22.5],
    completed: false
  }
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
const EFFORT_DEFAULTS = {
  'Deep Flow': { emoji: '🔮', idealClarity: 88, durationMins: 45, window: [9, 11.5] },
  'Steady Rhythm': { emoji: '🌿', idealClarity: 72, durationMins: 30, window: [17, 19.5] },
  'Light & Cozy': { emoji: '🍵', idealClarity: 40, durationMins: 15, window: [14, 16] }
};

// V2: chronotype, asked in the welcome tour and editable in Tune
// (feedback: "ask a few questions about me for more personal suggestions").
// It shifts the whole daily rhythm earlier or later, in hours.
const CHRONOTYPES = [
  { id: 'early', label: 'Early bird', icon: '🌅', shift: -1 },
  { id: 'middle', label: 'In between', icon: '🌤️', shift: 0 },
  { id: 'owl', label: 'Night owl', icon: '🦉', shift: 1.5 }
];

// A "typical day", drawn as the dashed comparison line in Tune
const BASELINE_INPUTS = {
  sleepHours: 7.5,
  sleepQuality: 'Restorative',
  dayLoad: 'Moderate',
  boostMatcha: false,
  boostWalk: false,
  boostNap: false
};

const SLEEP_MIN = 3.0; // V1 stopped at 5.0h (feedback: "let me enter less than 5 hours")
const SLEEP_MAX = 9.5;
const TOUR_KEY = 'chronoload.v2.tourSeen';
const CHRONO_KEY = 'chronoload.v2.chronotype';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// =========================================================
// PREDICTIVE MODEL — a pure function, so the app can also show
// *how* each number was calculated (V2 "ⓘ" explanations)
// =========================================================
function clarityBreakdown(h, p) {
  const s = p.chronoShift || 0;
  // Natural two-process circadian wave, shifted by chronotype:
  // morning peak, after-lunch dip, evening second wind, night wind-down
  const morningPeak = 33 * Math.exp(-Math.pow((h - (9.5 + s)) / 2.5, 2));
  const middayDip = -24 * Math.exp(-Math.pow((h - (14.5 + s)) / 1.9, 2));
  const eveningFlow = 21 * Math.exp(-Math.pow((h - (18.0 + s)) / 2.4, 2));
  const nightWindDown = -38 / (1 + Math.exp(-(h - (20.6 + s)) * 1.25));
  const rhythm = 62 + morningPeak + middayDip + eveningFlow + nightWindDown;

  // Sleep duration & quality
  const sleep = (p.sleepHours - 7.5) * 6.2;
  const quality =
    p.sleepQuality === 'Restorative' ? 4 : p.sleepQuality === 'Okay' ? 0 : -8;

  // Schedule load; a back-to-back day drains more as the afternoon goes on.
  // (V1 used Math.max here, so the drain never applied after 11 AM.)
  const load =
    (p.dayLoad === 'Light Day' ? 4 : p.dayLoad === 'Moderate' ? 0 : -9) +
    (p.dayLoad === 'Back-to-Back' ? Math.min(0, (h - 11) * -0.8) : 0);

  // Gentle micro-boosts
  const boosts =
    (p.boostMatcha ? 11 * Math.exp(-Math.pow((h - (14.2 + s)) / 2.3, 2)) : 0) +
    (p.boostWalk ? 9 * Math.exp(-Math.pow((h - (15.2 + s)) / 3.2, 2)) : 0) +
    (p.boostNap && h >= 14.0 + s
      ? 11 * Math.exp(-Math.pow((h - (17.5 + s)) / 4.2, 2))
      : 0);

  const raw = rhythm + sleep + quality + load + boosts;
  return { rhythm, sleep, quality, load, boosts, raw, clarity: Math.round(clamp(raw, 16, 98)) };
}

// [9, 11.5] -> "9:00 AM – 11:30 AM", shifted by the user's chronotype
function formatWindow(win: number[], shift = 0) {
  const [start, end] = win;
  return `${formatFriendlyTime(clamp(start + shift, 6, 23))} – ${formatFriendlyTime(
    clamp(end + shift, 6, 23)
  )}`;
}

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
  const hrs24 = Math.floor(decimalHour);
  const mins = Math.round((decimalHour - hrs24) * 60);
  const period = hrs24 >= 12 ? 'PM' : 'AM';
  const hrs12 = hrs24 % 12 === 0 ? 12 : hrs24 % 12;
  const mStr = String(mins === 60 ? 0 : mins).padStart(2, '0');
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

  // Predictive Model Inputs (Tune Tab + Home Quick Boosts)
  const [sleepHours, setSleepHours] = useState(7.5);
  const [sleepQuality, setSleepQuality] = useState('Restorative'); // 'Restless' | 'Okay' | 'Restorative'
  const [dayLoad, setDayLoad] = useState('Moderate'); // 'Light Day' | 'Moderate' | 'Back-to-Back'
  const [boostMatcha, setBoostMatcha] = useState(false);
  const [boostWalk, setBoostWalk] = useState(false);
  const [boostNap, setBoostNap] = useState(false);
  const [chronotype, setChronotype] = useState(() => {
    try {
      return localStorage.getItem(CHRONO_KEY) || 'middle';
    } catch {
      return 'middle';
    }
  });
  const [tunePing, setTunePing] = useState(0); // bumps on every Tune change → feedback

  // Queue & Auto-Tagger State
  const [tasks, setTasks] = useState(INITIAL_TASKS);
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
  const [learnedSessions, setLearnedSessions] = useState(24);
  const [personalFitScore, setPersonalFitScore] = useState(94);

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

  // Sprint timer tick
  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      setElapsedSecs((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  // =========================================================
  // 1. PREDICTIVE COGNITIVE RHYTHM MODEL (6:00 AM – 11:00 PM)
  // =========================================================
  const chronoInfo = CHRONOTYPES.find((c) => c.id === chronotype) || CHRONOTYPES[1];
  const chronoShift = chronoInfo.shift;

  // Everything the model needs, in one object (see clarityBreakdown above)
  const modelInputs = useMemo(
    () => ({ sleepHours, sleepQuality, dayLoad, boostMatcha, boostWalk, boostNap, chronoShift }),
    [sleepHours, sleepQuality, dayLoad, boostMatcha, boostWalk, boostNap, chronoShift]
  );

  const predictAtHour = useMemo(
    () => (h) => ({ hour: h, clarity: clarityBreakdown(h, modelInputs).clarity }),
    [modelInputs]
  );

  // Generate smooth wave points from 6.0 to 23.0
  const waveData = useMemo(() => {
    const pts = [];
    for (let h = 6.0; h <= 23.0; h += 0.5) {
      pts.push(predictAtHour(h));
    }
    return pts;
  }, [predictAtHour]);

  // V2: the same wave for a "typical day", drawn dashed in Tune for comparison
  const baselineWave = useMemo(() => {
    const inputs = { ...BASELINE_INPUTS, chronoShift };
    const pts = [];
    for (let h = 6.0; h <= 23.0; h += 0.5) {
      pts.push({ hour: h, clarity: clarityBreakdown(h, inputs).clarity });
    }
    return pts;
  }, [chronoShift]);

  const currentPrediction = useMemo(
    () => predictAtHour(currentHour),
    [predictAtHour, currentHour]
  );

  // V2: the parts that add up to the current Clarity % (shown in "ⓘ")
  const currentBreakdown = useMemo(
    () => clarityBreakdown(currentHour, modelInputs),
    [currentHour, modelInputs]
  );

  // Time presets follow the user's chronotype (an owl's "morning peak" is later)
  const timePresets = useMemo(
    () =>
      TIME_PRESETS.map((p) => {
        const hour = clamp(p.hour + chronoShift, 6, 23);
        return { ...p, hour, timeLabel: formatFriendlyTime(hour) };
      }),
    [chronoShift]
  );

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
    let dipPt = waveData[0];
    for (const pt of waveData) {
      if (pt.clarity > bestPt.clarity) bestPt = pt;
      if (pt.hour >= 12 && pt.hour <= 17 && pt.clarity < dipPt.clarity) {
        dipPt = pt;
      }
    }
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
      // Distance between current clarity and task's ideal clarity
      const diff = Math.abs(c - task.idealClarity);

      // Psychological state bonus
      let bonus = 0;
      if (c >= 78 && task.effortType === 'Deep Flow') bonus = 8;
      if (c >= 58 && c < 78 && task.effortType === 'Steady Rhythm') bonus = 10;
      if (c < 58 && task.effortType === 'Light & Cozy') bonus = 14;

      const rawScore = 100 - diff * 1.15 + bonus;
      const matchScore = Math.round(Math.max(32, Math.min(99, rawScore)));
      const windowLabel = formatWindow(task.window, chronoShift);

      // Friendly 1-sentence reason why this task fits right now
      let whyText = '';
      if (task.effortType === 'Deep Flow' && c >= 75) {
        whyText = `Matches your ${c}% clarity peak while mental friction is lowest.`;
      } else if (task.effortType === 'Steady Rhythm' && c >= 55) {
        whyText = `Fits your ${c}% creative rhythm without overloading working memory.`;
      } else if (task.effortType === 'Light & Cozy' && c < 58) {
        whyText = `Gentle ${task.durationMins}m win that protects your energy during this ${c}% dip.`;
      } else if (matchScore >= 75) {
        whyText = `Well-aligned with your current ${c}% cognitive bandwidth.`;
      } else {
        whyText = `Better saved for ${windowLabel} (needs ~${task.idealClarity}% clarity).`;
      }

      return {
        ...task,
        matchScore,
        whyText,
        windowLabel,
        gap: diff,
        bonus
      };
    });

    return scored.sort((a, b) => b.matchScore - a.matchScore);
  }, [tasks, currentPrediction.clarity, chronoShift]);

  // V2: suggestions on the Rhythm tab skip tasks the user said "Not now" to
  const rhythmSuggestions = useMemo(
    () => recommendedTasks.filter((t) => !snoozedIds.includes(t.id)),
    [recommendedTasks, snoozedIds]
  );
  const doneTasks = tasks.filter((t) => t.completed);

  // Active task in Focus Tab
  const activeTask = useMemo(() => {
    return (
      recommendedTasks.find((t) => t.id === activeTaskId) ||
      tasks.find((t) => t.id === activeTaskId) ||
      recommendedTasks[0] ||
      tasks[0]
    );
  }, [recommendedTasks, tasks, activeTaskId]);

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
    const lower = text.toLowerCase();

    let effortType = 'Steady Rhythm';

    if (
      lower.includes('proof') ||
      lower.includes('debug') ||
      lower.includes('code') ||
      lower.includes('python') ||
      lower.includes('algorithm') ||
      lower.includes('calculus') ||
      lower.includes('model')
    ) {
      effortType = 'Deep Flow';
    } else if (
      lower.includes('email') ||
      lower.includes('reply') ||
      lower.includes('tidy') ||
      lower.includes('clean') ||
      lower.includes('organize') ||
      lower.includes('schedule') ||
      lower.includes('receipt')
    ) {
      effortType = 'Light & Cozy';
    }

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
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, completed: true } : t)));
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

  // Start a Mindful Focus Sprint
  const startFocusSprint = (task) => {
    ambient.unlock(); // inside the click, so the browser allows sound
    setActiveTaskId(task.id);
    setElapsedSecs(0);
    setIsRunning(true);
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
    setCurrentHour(clamp(9.5 + chronoShift, 6, 23));
  };

  // Ambient sound follows the timer: plays while a session runs
  const soundOn = isRunning && !muted && ambientSound !== 'Quiet';
  useEffect(() => {
    ambient.set(ambientSound, soundOn);
  }, [ambientSound, soundOn]);
  useEffect(() => () => ambient.set(null, false), []);

  // Complete session & calibrate recommender
  const handleReflectionChoice = (feelingLabel) => {
    if (activeTask) {
      setTasks((prev) =>
        prev.map((t) => (t.id === activeTask.id ? { ...t, completed: true } : t))
      );
    }
    setIsRunning(false);
    setShowReflectionSheet(false);
    setLearnedSessions((n) => n + 1);
    // V2: the answer now matters. Agreeing check-ins raise Personal Fit,
    // "A Bit Draining" lowers it (explained in the Personal Fit "ⓘ")
    const delta = feelingLabel === 'A Bit Draining' ? -2 : 1;
    const nextFit = clamp(personalFitScore + delta, 50, 99);
    setPersonalFitScore(nextFit);
    notify(`Check-in saved (${feelingLabel}) • Personal Fit now ${nextFit}%`);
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

  // Clarity: each part rounded; the rhythm row absorbs the rounding so the rows add up
  const clarityRows = (() => {
    const b = currentBreakdown;
    const sleep = Math.round(b.sleep);
    const quality = b.quality;
    const load = Math.round(b.load);
    const boosts = Math.round(b.boosts);
    const total = Math.round(b.raw);
    const rhythm = total - sleep - quality - load - boosts;
    return { rhythm, sleep, quality, load, boosts, total, capped: total !== b.clarity };
  })();

  // Brain Match: a worked example with the task the app suggests right now
  const matchExample = rhythmSuggestions[0] || recommendedTasks[0] || null;
  const matchRows = matchExample
    ? (() => {
        const preClamp = Math.round(100 - matchExample.gap * 1.15 + matchExample.bonus);
        return {
          penalty: 100 + matchExample.bonus - preClamp,
          preClamp,
          capped: preClamp !== matchExample.matchScore
        };
      })()
    : null;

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
            href="https://github.com/cslayer0/hw1/blob/main/REPORT.md"
            target="_blank"
            rel="noreferrer"
            className="mt-3.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#6956C6] hover:underline"
          >
            <span>Version 2 · what changed after user interviews</span>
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
                  <span
                    className="text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: '#F5EFE6',
                      color: '#2D2A26'
                    }}
                  >
                    {formatFriendlyTime(currentHour)}
                  </span>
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
                    value={currentHour}
                    onChange={(e) => setCurrentHour(parseFloat(e.target.value))}
                    className="w-full h-2 rounded-lg cursor-pointer"
                    style={{ accentColor: brainAura.accent }}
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
                    <button
                      onClick={() => {
                        setBoostMatcha((v) => !v);
                        notify(
                          !boostMatcha
                            ? 'Added Matcha lift (+11% midday clarity)'
                            : 'Removed Matcha boost'
                        );
                      }}
                      className="text-[10px] font-semibold px-2.5 py-1 rounded-full border transition shrink-0"
                      style={{
                        backgroundColor: boostMatcha ? '#EBF5F0' : '#FAF6F0',
                        borderColor: boostMatcha ? '#689F84' : '#E6DEC8',
                        color: boostMatcha ? '#3E6E57' : '#6E675F'
                      }}
                    >
                      🍵 Matcha
                    </button>
                    <button
                      onClick={() => {
                        setBoostWalk((v) => !v);
                        notify(
                          !boostWalk
                            ? 'Added 15m Sunlight Walk (+9% afternoon lift)'
                            : 'Removed Sunlight Walk'
                        );
                      }}
                      className="text-[10px] font-semibold px-2.5 py-1 rounded-full border transition shrink-0"
                      style={{
                        backgroundColor: boostWalk ? '#FDF6E4' : '#FAF6F0',
                        borderColor: boostWalk ? '#E5B24C' : '#E6DEC8',
                        color: boostWalk ? '#946A16' : '#6E675F'
                      }}
                    >
                      ☀️ 15m Walk
                    </button>
                    <button
                      onClick={() => {
                        setBoostNap((v) => !v);
                        notify(
                          !boostNap
                            ? 'Added 20m Power Nap (+11% evening glow)'
                            : 'Removed Power Nap'
                        );
                      }}
                      className="text-[10px] font-semibold px-2.5 py-1 rounded-full border transition shrink-0"
                      style={{
                        backgroundColor: boostNap ? '#F1EEFC' : '#FAF6F0',
                        borderColor: boostNap ? '#8474D4' : '#E6DEC8',
                        color: boostNap ? '#5E4BB5' : '#6E675F'
                      }}
                    >
                      ☁️ Power Nap
                    </button>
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
                          Ideal window: {topTask.windowLabel}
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
                        <strong>{formatWindow(draftTaskPreview.window, chronoShift)}</strong> (needs ~
                        {draftTaskPreview.idealClarity}% clarity)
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
                          {task.durationMins}m • Best slot: {task.windowLabel}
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
                        setSleepHours(7.5);
                        setSleepQuality('Restorative');
                        setDayLoad('Moderate');
                        setBoostMatcha(false);
                        setBoostWalk(false);
                        setBoostNap(false);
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
                        🔮 Peak Deep Flow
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
                      Short night: ChronoLoad lowers your whole wave and suggests lighter tasks today.
                    </p>
                  )}

                  <div className="grid grid-cols-3 gap-1.5 mt-2.5">
                    {['Restless', 'Okay', 'Restorative'].map((q) => {
                      const active = sleepQuality === q;
                      return (
                        <button
                          key={q}
                          onClick={() => tune(() => setSleepQuality(q))}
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
                          onClick={() => tune(() => setDayLoad(item.id))}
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
                        ? 'Breathing in steady flow...'
                        : elapsedSecs === 0
                          ? 'Ready when you are'
                          : 'Session paused'}
                    </div>
                  </div>

                  {/* Play / Pause / +5m Controls
                      (V1 said "Resume" even before a session had started) */}
                  <div className="flex items-center gap-2.5 mt-5">
                    <button
                      onClick={() => {
                        ambient.unlock();
                        setIsRunning((r) => !r);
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
                      onClick={() => setElapsedSecs((s) => s + 300)}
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
                  onClick={() => setShowReflectionSheet(true)}
                  className="w-full py-3 rounded-2xl text-xs font-extrabold text-white flex items-center justify-center gap-1.5 shadow-sm transition hover:opacity-95"
                  style={{ backgroundColor: '#689F84' }}
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Complete Session & Reflect</span>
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
                    How did this task feel on your brain? Your answer teaches ChronoLoad your personal rhythm.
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
                  🧠 Learned from <strong>{learnedSessions} mindful reflections</strong>
                </span>
                <span className="flex items-center gap-0.5 whitespace-nowrap shrink-0">
                  <span className="font-extrabold text-[#689F84]">
                    {personalFitScore}% Personal Fit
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
                    rhythm type and tasks. No sensors, no calendar, no account, and nothing is
                    sent anywhere. The “{learnedSessions} reflections” history is example data
                    in this prototype.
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
                    <strong>{formatFriendlyTime(currentHour)}</strong>. It adds up these parts:
                  </p>
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-[#EDE6DB]">
                      {[
                        {
                          k: `Daily rhythm at this hour (${chronoInfo.label.toLowerCase()})`,
                          v: `${clarityRows.rhythm}`
                        },
                        { k: `Sleep: ${sleepHours.toFixed(1)}h vs 7.5h`, v: fmtSigned(clarityRows.sleep) },
                        { k: `Sleep quality: ${sleepQuality}`, v: fmtSigned(clarityRows.quality) },
                        { k: `Schedule: ${dayLoad}`, v: fmtSigned(clarityRows.load) },
                        { k: 'Boosts (matcha, walk, nap)', v: fmtSigned(clarityRows.boosts) }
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
                      ? `The parts add up to ${clarityRows.total}, so it is capped: Clarity always stays between 16% and 98%. `
                      : 'Parts are rounded. Clarity always stays between 16% and 98%. '}
                    The daily rhythm is a typical human curve (morning peak, after-lunch dip,
                    evening second wind), moved earlier or later by your rhythm type. It is an
                    estimate, not a measurement.
                  </p>
                </>
              )}

              {sheet === 'match' && (
                <>
                  <p className="text-xs text-[#5C554E] leading-relaxed mb-3">
                    Brain Match compares how clear your mind is <em>now</em> with how much clarity
                    a task needs. The closer they are, the higher the match.
                  </p>
                  {matchExample && matchRows ? (
                    <>
                      <div className="text-[11px] font-bold text-[#2D2A26] mb-1">
                        Example: “{matchExample.title}”
                      </div>
                      <table className="w-full text-xs">
                        <tbody className="divide-y divide-[#EDE6DB]">
                          {[
                            { k: 'Your clarity now', v: `${currentPrediction.clarity}%` },
                            { k: 'This task needs about', v: `${matchExample.idealClarity}%` },
                            { k: 'Start from', v: '100' },
                            {
                              k: `Gap of ${matchExample.gap} point${matchExample.gap === 1 ? '' : 's'} × 1.15`,
                              v: fmtSigned(-matchRows.penalty)
                            },
                            {
                              k: 'Bonus: effort type suits this clarity level',
                              v: fmtSigned(matchExample.bonus)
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
                        {matchRows.capped
                          ? `That adds up to ${matchRows.preClamp}, so it is capped: matches stay between 32% and 99%. `
                          : 'Matches stay between 32% and 99%. '}
                        Bonus: +8 for Deep Flow when clarity is 78%+, +10 for Steady Rhythm at
                        58–77%, +14 for Light &amp; Cozy below 58%.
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
                    Personal Fit shows how often your check-ins after a focus session agreed with
                    ChronoLoad’s prediction.
                  </p>
                  <ul className="space-y-1">
                    <li>
                      🌊 <strong>Effortless Flow</strong> or 🌱 <strong>Just Right</strong>: the
                      prediction was right, <strong>+1</strong>.
                    </li>
                    <li>
                      ☁️ <strong>A Bit Draining</strong>: the prediction was too optimistic,{' '}
                      <strong>−2</strong>.
                    </li>
                  </ul>
                  <p className="text-[10px] text-[#8C847A]">
                    In this prototype the starting history ({learnedSessions} reflections,{' '}
                    {personalFitScore}%) is example data. A full version would use your check-ins
                    to reshape your own energy wave.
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
                      <strong className="text-[#2D2A26]">Personal Fit %</strong>: how often your
                      check-ins agreed with the predictions.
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
