import { describe, expect, it } from 'vitest';
import { createTilt, follow, FOLLOW_FULL, FOLLOW_LEFT, step, TILT_RANGE, type Axis } from '../../src/scene/office/head';

/** Runs `axis` on its spring for `seconds`, in frames of 1/60 s; returns every position it went through. */
const run = (axis: Axis, seconds: number): number[] => {
  const path: number[] = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    step(axis, 1 / 60);
    path.push(axis.at);
  }
  return path;
};

describe('the head following the mouse', () => {
  it('stays in the middle with the mouse in the middle, and goes all the way to the screen before the edge', () => {
    expect(follow(0, 13.2)).toBe(0);
    expect(follow(FOLLOW_FULL, 13.2)).toBeCloseTo(13.2);
    expect(follow(1, 13.2)).toBeCloseTo(13.2);
    expect(follow(-1, 13.2)).toBeCloseTo(-FOLLOW_LEFT);
  });

  it('goes steadily one way as the mouse goes that way', () => {
    let last = -Infinity;
    for (let t = -1; t <= 1; t += 0.01) {
      const at = follow(t, 13.2);
      expect(at).toBeGreaterThanOrEqual(last);
      last = at;
    }
  });
});

describe('the head on its spring', () => {
  it('arrives in about a second, without going past its target, and stops there', () => {
    const axis: Axis = { at: 0, speed: 0, to: 13.2 };
    const path = run(axis, 4);
    expect(Math.max(...path)).toBeLessThanOrEqual(13.2);
    expect(path[60]).toBeGreaterThan(13.2 * 0.95);
    expect(axis).toEqual({ at: 13.2, speed: 0, to: 13.2 });
  });

  it('keeps its speed when its target changes on the way: only the pull changes', () => {
    const axis: Axis = { at: 0, speed: 0, to: 1 };
    run(axis, 0.3);
    const before = axis.speed;
    axis.to = 13.2;
    step(axis, 0.001);
    expect(Math.abs(axis.speed - before)).toBeLessThan(0.5);
  });

  it('gives the same place in one long step as in many short ones', () => {
    const many: Axis = { at: 0, speed: 0, to: 5 };
    const one: Axis = { at: 0, speed: 0, to: 5 };
    for (let i = 0; i < 20; i++) step(many, 0.01);
    step(one, 0.2);
    expect(one.at).toBeCloseTo(many.at, 6);
    expect(one.speed).toBeCloseTo(many.speed, 6);
  });
});

describe('the phone tilt', () => {
  it('takes the way the phone is held as the rest', () => {
    const tilt = createTilt();
    expect(tilt(4, 60)).toEqual([0, 0]);
  });

  it('leaves tremors out and reaches the edge at its range', () => {
    const tilt = createTilt();
    tilt(0, 60);
    expect(tilt(0.5, 60.5)).toEqual([0, 0]);
    const [x, y] = tilt(TILT_RANGE * 2, 60 - TILT_RANGE * 2);
    expect(x).toBe(1);
    expect(y).toBe(1);
  });

  it('gives the same head for the same tilt, in steps, so that a phone held still draws nothing new', () => {
    const tilt = createTilt();
    tilt(0, 60);
    const [x] = tilt(6.01, 60);
    expect(x * 40).toBeCloseTo(Math.round(x * 40));
  });

  it('slowly takes a new way of holding the phone as the rest', () => {
    const tilt = createTilt();
    tilt(0, 60);
    let x = 1;
    for (let i = 0; i < 2000; i++) [x] = tilt(10, 60);
    expect(x).toBe(0);
  });
});
