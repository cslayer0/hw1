import { describe, expect, it } from 'vitest';
import cases from './parity-cases.json';
import {
  EFFORTS, TYPICAL_DAY, brainMatch, checkinsToCsv, explainClarity, personalClarity, personalFit,
  personalMatch, predictClarity, predictSession, type ClarityCheckin, type DayInputs, type Effort
} from './index';

const typical: DayInputs = { ...TYPICAL_DAY, chronotype: 'middle' };
const at = (rating: number): ClarityCheckin => ({ ...typical, at: '2026-12-24T09:00:00Z', hour: 10, rating });

describe('the app gives the same answers as Python', () => {
  it.each(cases.map((c, i) => [i, c] as const))('case %i', (_, c) => {
    const day: DayInputs = {
      chronotype: c.chronotype, sleepHours: c.sleep_hours, sleepQuality: c.sleep_quality,
      dayLoad: c.day_load, matcha: !!c.matcha, walk: !!c.walk, nap: !!c.nap
    };
    const clarity = predictClarity(c.hour, day);
    // weights are exported with 5 decimals, so allow a tiny difference
    expect(Math.abs(clarity - c.clarity)).toBeLessThan(0.05);
    predictSession(clarity, c.effort_type as Effort, c.duration_mins).forEach((p, i) =>
      expect(Math.abs(p - c.proba[i])).toBeLessThan(0.002)
    );
  });
});

describe('predictions behave sensibly', () => {
  it('a bad night lowers clarity all day', () => {
    for (let h = 7; h <= 23; h++)
      expect(predictClarity(h, { ...typical, sleepHours: 4.5, sleepQuality: 'Restless' }))
        .toBeLessThan(predictClarity(h, typical));
  });
  it('hard work wins at the peak, light work in a low', () => {
    const best = (clarity: number) =>
      EFFORTS.reduce((a, b) => (brainMatch(clarity, b, 30) > brainMatch(clarity, a, 30) ? b : a));
    expect(best(92)).toBe('Deep Flow');
    expect(best(67)).toBe('Steady Rhythm');
    expect(best(40)).toBe('Light & Cozy');
  });
  it('the explanation adds up to the prediction', () => {
    const day = { ...typical, sleepHours: 5, sleepQuality: 'Okay', dayLoad: 'Back-to-Back', matcha: true };
    const e = explainClarity(15, day, 3);
    expect(e.typical + e.sleep + e.quality + e.load + e.boosts + e.personal).toBeCloseTo(e.total, 6);
    expect(e.total).toBeCloseTo(predictClarity(15, day, 3), 6);
  });
});

describe('learning from check-ins', () => {
  it('starts neutral and moves towards the user', () => {
    const low = predictClarity(10, typical) - 20;
    const one = personalClarity([at(low)]);
    const ten = personalClarity(Array(10).fill(at(low)));
    expect(personalClarity([])).toBe(0);
    expect(one).toBeLessThan(0);
    expect(ten).toBeLessThan(one);
    expect(ten).toBeGreaterThan(-20);
  });
  it('a draining session lowers only that kind of task', () => {
    const log = [{ ...typical, at: '', hour: 10, effort: 'Deep Flow' as Effort, durationMins: 45, outcome: 'A Bit Draining' as const }];
    expect(personalMatch(log, 'Deep Flow', 0)).toBeLessThan(0);
    expect(personalMatch(log, 'Light & Cozy', 0)).toBe(0);
  });
  it('Personal Fit is empty without check-ins and 100 for a perfect guess', () => {
    expect(personalFit([])).toBeNull();
    expect(personalFit([at(predictClarity(10, typical))])).toBe(100);
  });
  it('exports the columns the training script reads', () => {
    expect(checkinsToCsv('clarity', [at(80)], [])).toBe(
      'user_id,day,hour,chronotype,sleep_hours,sleep_quality,day_load,matcha,walk,nap,clarity_rating\n' +
      'me,2026-12-24,10,middle,7.5,Restorative,Moderate,0,0,0,80\n'
    );
  });
});
