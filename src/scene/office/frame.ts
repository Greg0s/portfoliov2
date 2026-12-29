/**
 * The office's frame (office spec §3 and §5): the picture is composed for a frame of 1440 × 900 px on desktop and
 * 390 × 844 px on phones, and scaled to cover the contact section, as the still image is. Everything laid over the
 * scene in HTML (the sky, the screen, the pictures, the text) is placed in the frame's pixels, as in the mockup.
 */
import type { Framing } from './framings';

export interface FrameSpec {
  w: number;
  h: number;
  /** Where the arrival's camera move is aimed, the vanishing point of the room and the desk. */
  axis: [number, number];
  /** How far the town (`tilt`) and the sky (`tiltSky`) sit lower at the start of the arrival. */
  tilt: number;
  tiltSky: number;
  /** The planet B 612, at rest, once the sky has risen: it comes there from the journey's own planet (view.ts). */
  planet: [number, number];
  /** Where the sky's stars are scattered. */
  sky: { x0: number; x1: number; y0: number; y1: number };
  /** The shooting star now and then, and the welcome one: start, length, travel. */
  shoot: { x: number; y: number; w: number; dx: number; dy: number };
  welcome: { x: number; y: number; w: number; dx: number; dy: number };
  /** The moon at night: centre and diameter. */
  moon: [number, number, number];
  /**
   * The moon at dawn, further along its way toward where it sets (the time-lapse from night to dawn glides it there):
   * centre.
   */
  moonDawn: [number, number];
  /**
   * How far each depth slides for each unit of the head (x, y): the mouse moves it from −1 to 1 on computers, beyond
   * toward the screen; the phone's tilt from −1 to 1, within the layers' margin.
   */
  par: { far: [number, number]; city: [number, number]; room: [number, number]; desk: [number, number] };
  /** The flare's width and the number of stars in the light-speed jump. */
  flare: number;
  jumpStars: number;
  /** The seed of the sky's stars, clouds and jump. */
  seed: number;
}

export const FRAMES: Record<Framing, FrameSpec> = {
  desktop: {
    w: 1440,
    h: 900,
    axis: [720, 450],
    tilt: 560,
    tiltSky: 336,
    planet: [705, 114],
    sky: { x0: 460, x1: 1400, y0: 70, y1: 200 },
    shoot: { x: 1290, y: 60, w: 150, dx: -300, dy: 155 },
    welcome: { x: 1330, y: 78, w: 230, dx: -350, dy: 128 },
    moon: [1290, 165, 20],
    moonDawn: [1180, 160],
    par: { far: [2, 1.2], city: [4, 2.4], room: [8, 4.5], desk: [13, 7] },
    flare: 1300,
    jumpStars: 200,
    seed: 17,
  },
  mobile: {
    w: 390,
    h: 844,
    axis: [195, 300],
    tilt: 480,
    tiltSky: 39,
    planet: [195, 209],
    sky: { x0: 20, x1: 370, y0: 228, y1: 330 },
    shoot: { x: 378, y: 232, w: 56, dx: -76, dy: 18 },
    welcome: { x: 392, y: 210, w: 84, dx: -136, dy: 30 },
    moon: [352, 246, 14],
    moonDawn: [318, 244],
    par: { far: [1.5, 1], city: [3, 2], room: [7, 6], desk: [12, 10] },
    flare: 520,
    jumpStars: 120,
    seed: 61,
  },
};

/** The framing of a viewport: the phone's under 768 px, as the still image's. */
export function framingOf(width: number): Framing {
  return width < 768 ? 'mobile' : 'desktop';
}

export interface Fit {
  /** Scale from frame px to CSS px, and where the frame's top-left corner lands in the section. */
  k: number;
  x: number;
  y: number;
}

/** The frame scaled to cover a `width` × `height` section, centred. */
export function coverFit(spec: Pick<FrameSpec, 'w' | 'h'>, width: number, height: number): Fit {
  const k = Math.max(width / spec.w, height / spec.h);
  return { k, x: (width - spec.w * k) / 2, y: (height - spec.h * k) / 2 };
}

/** The highest the planet may sit on screen, in CSS px: its halo (about 36 px across) and its label stay whole. */
export const PLANET_TOP = 28;

/**
 * Where the planet sits in the frame once the frame covers the section. On a computer, a screen much wider than the
 * frame's 16:10 crops the sky's top, and the planet went up against the screen's edge (6 px from the top on a
 * 1536 × 730 laptop), its halo and label cut: it comes down just enough to stay whole, `PLANET_TOP` px from the top,
 * and no further (Grégoire's choice of 24 November 2026). The arrival starts it from the
 * journey's own planet all the same (`update` in view.ts).
 */
export function planetIn(spec: Pick<FrameSpec, 'w' | 'planet'>, fit: Fit): [number, number] {
  const [x, y] = spec.planet;
  if (spec.w < 768) return [x, y];
  const lowest = (PLANET_TOP - fit.y) / fit.k;
  return [x, Math.max(y, lowest)];
}
