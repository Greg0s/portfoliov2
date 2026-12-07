import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  asMoment,
  currentMoment,
  momentAt,
  momentFromSearch,
  msUntilNextChange,
  onMomentChange,
} from '../../src/scene/time';

const at = (hours: number, minutes = 0, seconds = 0): Date => new Date(2026, 9, 23, hours, minutes, seconds);

describe('momentAt', () => {
  it('is night from 8 pm to 6 am, dawn until noon and dusk from noon on, bounds included', () => {
    expect(momentAt(at(0))).toBe('nuit');
    expect(momentAt(at(5, 59, 59))).toBe('nuit');
    expect(momentAt(at(6))).toBe('aube');
    expect(momentAt(at(11, 59, 59))).toBe('aube');
    expect(momentAt(at(12))).toBe('crepuscule');
    expect(momentAt(at(19, 59, 59))).toBe('crepuscule');
    expect(momentAt(at(20))).toBe('nuit');
    expect(momentAt(at(23, 59, 59))).toBe('nuit');
  });

  it('reads a moment from text, dusk for anything else', () => {
    expect(asMoment('nuit')).toBe('nuit');
    expect(asMoment('aube')).toBe('aube');
    expect(asMoment(undefined)).toBe('crepuscule');
    expect(asMoment('midi')).toBe('crepuscule');
  });
});

describe('the ?heure= parameter', () => {
  it('forces a moment over the clock', () => {
    expect(momentFromSearch('?heure=aube')).toBe('aube');
    expect(currentMoment(at(18), '?heure=aube')).toBe('aube');
    expect(currentMoment(at(8), '?still=1&heure=crepuscule')).toBe('crepuscule');
    expect(currentMoment(at(8), '?heure=nuit')).toBe('nuit');
  });

  it('is ignored when it names no moment', () => {
    expect(momentFromSearch('?heure=midi')).toBeUndefined();
    expect(currentMoment(at(8), '?heure=midi')).toBe('aube');
    expect(currentMoment(at(13), '')).toBe('crepuscule');
  });
});

describe('moment changes', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('come at 6 am, noon and 8 pm', () => {
    expect(msUntilNextChange(at(5, 59))).toBe(60_000);
    expect(msUntilNextChange(at(11, 59))).toBe(60_000);
    expect(msUntilNextChange(at(12))).toBe(8 * 3_600_000);
    expect(msUntilNextChange(at(20))).toBe(10 * 3_600_000);
    expect(msUntilNextChange(at(23, 0))).toBe(7 * 3_600_000);
  });

  it('are announced during the visit, unless the URL forces a moment', () => {
    vi.useFakeTimers({ now: at(11, 59) });
    const seen: string[] = [];
    const stop = onMomentChange((moment) => seen.push(moment), '');
    const stopForced = onMomentChange((moment) => seen.push(`forced ${moment}`), '?heure=aube');
    vi.advanceTimersByTime(2 * 60_000);
    expect(seen).toEqual(['crepuscule']);
    vi.advanceTimersByTime(8 * 3_600_000);
    expect(seen).toEqual(['crepuscule', 'nuit']);
    vi.advanceTimersByTime(10 * 3_600_000);
    expect(seen).toEqual(['crepuscule', 'nuit', 'aube']);
    stop();
    stopForced();
    vi.advanceTimersByTime(24 * 3_600_000);
    expect(seen).toHaveLength(3);
  });

  it('stop once the visitor chose a moment at the office', () => {
    vi.useFakeTimers({ now: at(11, 59) });
    const store = new Map<string, string>();
    vi.stubGlobal('sessionStorage', { getItem: (key: string) => store.get(key) ?? null });
    const seen: string[] = [];
    const stop = onMomentChange((moment) => seen.push(moment), '');
    vi.advanceTimersByTime(2 * 60_000);
    store.set('heure', 'aube');
    vi.advanceTimersByTime(8 * 3_600_000);
    expect(seen).toEqual(['crepuscule']);
    stop();
    vi.unstubAllGlobals();
  });
});
