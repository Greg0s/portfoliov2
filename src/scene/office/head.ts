/**
 * The head at the office (office spec §6): where the visitor's head goes as the mouse crosses the scene on computers,
 * or as the phone tilts, and how it gets there. Pure functions, no DOM: `view.ts` drives them, the unit tests check
 * them.
 */

/** How far the head follows the mouse to the left, in the head's units (the desk slides `par.desk` px for each). */
export const FOLLOW_LEFT = 4;
/** Where the mouse brings the head all the way to the screen: three quarters of the way to the section's right edge. */
export const FOLLOW_FULL = 0.75;
/**
 * The head moves on a critically damped spring (rad/s): it starts and stops softly, with no kink when its target
 * changes (the screen taken or let go), and never overshoots. About 0.95 s to settle.
 */
export const HEAD_SPRING = 5;
/** Below these, the head has arrived: it stops there, so that a head at rest draws nothing. */
const SETTLED = { position: 0.0005, speed: 0.002 };

/** Smoothstep: 0 below 0, 1 above 1, eased in and out between. */
export function smooth(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

/**
 * Where the head goes for the mouse at `t` across the section (−1 at its left edge, 1 at its right): to the right, up to
 * `right`, the lean that shows the whole screen, reached at `FOLLOW_FULL`; to the left, a little, up to `FOLLOW_LEFT`.
 * Eased at both ends, so that the middle of the scene stays calm and the screen's edge comes softly.
 */
export function follow(t: number, right: number): number {
  return t >= 0 ? right * smooth(t / FOLLOW_FULL) : -FOLLOW_LEFT * smooth(-t);
}

/** One axis of the head on its spring: where it is, how fast it goes, and where it heads. */
export interface Axis {
  at: number;
  speed: number;
  to: number;
}

/** Moves `axis` `seconds` along its spring toward its target, exactly (no step size to tune); stops it once there. */
export function step(axis: Axis, seconds: number): void {
  const d = axis.at - axis.to;
  const c = axis.speed + HEAD_SPRING * d;
  const e = Math.exp(-HEAD_SPRING * seconds);
  axis.at = axis.to + (d + c * seconds) * e;
  axis.speed = (axis.speed - HEAD_SPRING * c * seconds) * e;
  if (Math.abs(axis.at - axis.to) < SETTLED.position && Math.abs(axis.speed) < SETTLED.speed) {
    axis.at = axis.to;
    axis.speed = 0;
  }
}

/** The tilt (degrees) that brings the head to the edge of its range, on phones. */
export const TILT_RANGE = 18;
/** How fast the rest follows the way the phone is held: this share of the gap, at each reading. */
export const TILT_REST = 0.004;
/** Tilts smaller than this share of the range are tremors, left out; the rest is rounded to steps of 1/40. */
const TILT_QUIET = 0.05;
const TILT_STEPS = 40;

/**
 * Follows a phone's tilt, as the head follows the mouse on computers. The way the phone is held becomes the rest,
 * slowly, so that the visitor never has to hold it a given way; small tremors are left out and the rest is rounded, so
 * that a phone held still gives the same head at every reading, and draws nothing. Returns the head for a reading of
 * the phone's left-right (`gamma`) and front-back (`beta`) tilts, from −1 to 1 on each axis.
 */
export function createTilt(): (gamma: number, beta: number) => [number, number] {
  let held: [number, number] | null = null;
  const quiet = (v: number): number => {
    const c = Math.max(-1, Math.min(1, v));
    return Math.abs(c) < TILT_QUIET ? 0 : Math.round(c * TILT_STEPS) / TILT_STEPS;
  };
  return (gamma, beta) => {
    held ??= [gamma, beta];
    held[0] += (gamma - held[0]) * TILT_REST;
    held[1] += (beta - held[1]) * TILT_REST;
    // Tilted to the right, the head goes right, as the mouse moved right; tilted forward or back, it goes up or down.
    return [quiet((gamma - held[0]) / TILT_RANGE), quiet(-(beta - held[1]) / TILT_RANGE)];
  };
}
