import { describe, expect, it } from 'vitest';
import manifest from '../../src/scene/planet/loops.json';
import { LOOPS } from '../../src/scene/planet/wind';

describe('the planet loops manifest', () => {
  const sets = Object.entries(manifest);

  it('has a desktop and a mobile set', () => {
    expect(sets.map(([name]) => name).sort()).toEqual(['desktop', 'mobile']);
  });

  it.each(sets)('names only parts the wind moves, each with its videos and a place on the still (%s)', (_, set) => {
    expect(set.size).toBeGreaterThan(0);
    expect(set.base).toMatch(/\.avif$/);
    for (const part of set.parts) {
      expect(Object.keys(LOOPS)).toContain(part.name);
      expect(part.src).toMatch(/\.mp4$/);
      expect(part.planes).toMatch(/-planes\.mp4$/);
      for (const value of [part.x, part.y, part.w, part.h]) expect(Number.isFinite(value)).toBe(true);
    }
  });
});
