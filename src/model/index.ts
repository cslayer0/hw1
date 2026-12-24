// Runs the two trained models inside the browser (no server needed):
// a neural network for clarity and a decision tree for the recommender.
// The weights come from `python ml/train.py`; nothing in here is hand-tuned.
import raw from './chronoload-model.json';

export type Effort = 'Deep Flow' | 'Steady Rhythm' | 'Light & Cozy';
export type Outcome = 'A Bit Draining' | 'Just Right' | 'Effortless Flow';

export interface DayInputs {
  chronotype: string; // 'early' | 'middle' | 'owl'
  sleepHours: number;
  sleepQuality: string; // 'Restless' | 'Okay' | 'Restorative'
  dayLoad: string; // 'Light Day' | 'Moderate' | 'Back-to-Back'
  matcha: boolean;
  walk: boolean;
  nap: boolean;
}

interface Net {
  mean: number[];
  scale: number[];
  weights: number[][][]; // per layer: [input][output]
  biases: number[][];
}
// Node i asks "is input feature[i] <= threshold[i]?" and goes to yes[i] or no[i].
// feature -1 marks a leaf: `sessions` training sessions ended there, with these `chances`.
interface Tree {
  feature: number[];
  threshold: number[];
  yes: number[];
  no: number[];
  sessions: number[];
  chances: number[][];
}
const model = raw as unknown as {
  clarity: Net;
  session: Tree;
  outcomes: Outcome[];
  outcomeValues: number[];
  kClarity: number;
  kSession: number;
  testMae: number;
  trainedOn: { checkins: number; sessions: number; people: number };
};

export const OUTCOMES = model.outcomes;
export const TEST_MAE = model.testMae;
export const TRAINED_ON = model.trainedOn;
export const EFFORTS: Effort[] = ['Deep Flow', 'Steady Rhythm', 'Light & Cozy'];

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// Standardise the inputs, then: weighted sums, tanh, ..., last layer left as is
function forward(net: Net, input: number[]): number[] {
  let x = input.map((v, i) => (v - net.mean[i]) / net.scale[i]);
  net.weights.forEach((w, layer) => {
    const out = net.biases[layer].map((bias, j) =>
      x.reduce((sum, v, i) => sum + v * w[i][j], bias)
    );
    x = layer < net.weights.length - 1 ? out.map(Math.tanh) : out;
  });
  return x;
}

// ---------------------------------------------------------------------------
// Model 1: clarity. Column order must match clarity_features() in ml/train.py.
// ---------------------------------------------------------------------------
function rawClarity(hour: number, d: DayInputs): number {
  const chrono = { early: -1, middle: 0, owl: 1 }[d.chronotype] ?? 0;
  const quality = { Restless: 0, Okay: 1, Restorative: 2 }[d.sleepQuality] ?? 1;
  const load = { 'Light Day': 0, Moderate: 1, 'Back-to-Back': 2 }[d.dayLoad] ?? 1;
  return forward(model.clarity, [
    hour,
    chrono,
    Number(chrono === 0),
    d.sleepHours,
    quality,
    Number(quality === 1),
    load,
    Number(load === 1),
    Number(d.matcha),
    Number(d.walk),
    Number(d.nap)
  ])[0];
}

/** Predicted clarity 0-100. `personal` is the correction learned from check-ins. */
export function predictClarity(hour: number, d: DayInputs, personal = 0): number {
  return clamp(rawClarity(hour, d) + personal, 0, 100);
}

export const TYPICAL_DAY = {
  sleepHours: 7.5,
  sleepQuality: 'Restorative',
  dayLoad: 'Moderate',
  matcha: false,
  walk: false,
  nap: false
};

/**
 * Splits one prediction into parts that add up exactly (Shapley values).
 * Start: a typical day at the same hour. Each part is how much the prediction
 * moves when that input changes to the user's value, averaged over every order
 * in which the inputs could be changed, so no input gets credit for being first.
 */
export function explainClarity(hour: number, d: DayInputs, personal = 0) {
  const groups: Partial<DayInputs>[] = [
    { sleepHours: d.sleepHours },
    { sleepQuality: d.sleepQuality },
    { dayLoad: d.dayLoad },
    { matcha: d.matcha, walk: d.walk, nap: d.nap }
  ];
  const n = groups.length;
  const value = Array.from({ length: 1 << n }, (_, set) =>
    rawClarity(
      hour,
      groups.reduce<DayInputs>(
        (acc, g, i) => (set & (1 << i) ? { ...acc, ...g } : acc),
        { ...TYPICAL_DAY, chronotype: d.chronotype }
      )
    )
  );
  const fact = [1, 1, 2, 6, 24];
  const parts = groups.map((_, i) => {
    let sum = 0;
    for (let set = 0; set < 1 << n; set++) {
      if (set & (1 << i)) continue;
      const size = groups.filter((__, j) => set & (1 << j)).length;
      sum += ((fact[size] * fact[n - size - 1]) / fact[n]) * (value[set | (1 << i)] - value[set]);
    }
    return sum;
  });
  const [sleep, quality, load, boosts] = parts;
  return { typical: value[0], sleep, quality, load, boosts, personal, total: value[(1 << n) - 1] + personal };
}

// ---------------------------------------------------------------------------
// Model 2: how would a focus session on this task feel right now?
// ---------------------------------------------------------------------------
// Inputs of the tree, in the order of session_features() in ml/train.py
const CLARITY = 0;
const DURATION = 4;

/** Walks down the decision tree and keeps the answers, so the app can show them. */
export function explainSession(clarity: number, effort: Effort, durationMins: number) {
  const t = model.session;
  const x = [clarity, ...EFFORTS.map((e) => Number(e === effort)), durationMins];
  const low = [-Infinity, -Infinity, -Infinity, -Infinity, -Infinity];
  const high = [Infinity, Infinity, Infinity, Infinity, Infinity];
  let node = 0;
  while (t.feature[node] >= 0) {
    const f = t.feature[node];
    const yes = x[f] <= t.threshold[node];
    if (yes) high[f] = Math.min(high[f], t.threshold[node]);
    else low[f] = Math.max(low[f], t.threshold[node]);
    node = yes ? t.yes[node] : t.no[node];
  }
  // Which effort types end up in this leaf (the tree may not need to separate them all)
  const forced = EFFORTS.filter((_, i) => low[i + 1] > 0);
  const kinds = forced.length ? forced : EFFORTS.filter((_, i) => high[i + 1] === Infinity);
  return {
    chances: t.chances[node],
    sessions: t.sessions[node],
    kinds,
    clarity: [Math.max(0, low[CLARITY]), Math.min(100, high[CLARITY])],
    minutes: [Math.max(0, low[DURATION]), high[DURATION]]
  };
}

/** Chances of [A Bit Draining, Just Right, Effortless Flow]; they add up to 1. */
export const predictSession = (clarity: number, effort: Effort, durationMins: number): number[] =>
  explainSession(clarity, effort, durationMins).chances;

/** Average value of the predicted outcome: flow 100, just right 60, draining 0. */
export const expectedScore = (chances: number[]) =>
  chances.reduce((sum, p, i) => sum + p * model.outcomeValues[i], 0);

export const outcomeValue = (o: Outcome) => model.outcomeValues[OUTCOMES.indexOf(o)];

/** Brain Match 0-100, used to rank tasks. */
export const brainMatch = (clarity: number, effort: Effort, mins: number, personal = 0) =>
  clamp(expectedScore(predictSession(clarity, effort, mins)) + personal, 0, 100);

// ---------------------------------------------------------------------------
// Learning from the user's own check-ins
// ---------------------------------------------------------------------------
export interface ClarityCheckin extends DayInputs {
  at: string; // ISO time it was saved
  hour: number;
  rating: number;
}
export interface SessionCheckin extends DayInputs {
  at: string;
  hour: number;
  effort: Effort;
  durationMins: number;
  outcome: Outcome;
}

// A cautious average: with few check-ins it stays near 0 (the average person),
// with many it approaches the user's real difference. k was measured in training.
const shrunkMean = (misses: number[], k: number) =>
  misses.length ? misses.reduce((a, b) => a + b, 0) / (misses.length + k) : 0;

export const personalClarity = (log: ClarityCheckin[]) =>
  shrunkMean(log.map((c) => c.rating - rawClarity(c.hour, c)), model.kClarity);

export function personalMatch(log: SessionCheckin[], effort: Effort, clarityShift: number) {
  return shrunkMean(
    log
      .filter((s) => s.effort === effort)
      .map(
        (s) =>
          outcomeValue(s.outcome) -
          expectedScore(predictSession(predictClarity(s.hour, s, clarityShift), effort, s.durationMins))
      ),
    model.kSession
  );
}

/**
 * Personal Fit: 100 minus the average miss. Every check-in is compared with what
 * the app would have predicted *before* seeing it. null until there is one.
 */
export function personalFit(log: ClarityCheckin[]): number | null {
  if (!log.length) return null;
  const misses = log.map((c, i) =>
    Math.abs(c.rating - predictClarity(c.hour, c, personalClarity(log.slice(0, i))))
  );
  return Math.round(100 - misses.reduce((a, b) => a + b, 0) / misses.length);
}

/** The user's check-ins as CSV, with the columns ml/train.py expects. */
export function checkinsToCsv(kind: 'clarity' | 'sessions', clarity: ClarityCheckin[], sessions: SessionCheckin[]) {
  const head = 'user_id,day,hour,chronotype,sleep_hours,sleep_quality,day_load,matcha,walk,nap';
  const base = (c: ClarityCheckin | SessionCheckin) =>
    ['me', c.at.slice(0, 10), c.hour, c.chronotype, c.sleepHours, c.sleepQuality, c.dayLoad,
      Number(c.matcha), Number(c.walk), Number(c.nap)].join(',');
  const rows =
    kind === 'clarity'
      ? [`${head},clarity_rating`, ...clarity.map((c) => `${base(c)},${c.rating}`)]
      : [`${head},effort_type,duration_mins,outcome`,
          ...sessions.map((s) => `${base(s)},${s.effort},${s.durationMins},${s.outcome}`)];
  return rows.join('\n') + '\n';
}
