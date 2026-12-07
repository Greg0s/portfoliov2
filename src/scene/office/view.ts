/**
 * The office at the end of the journey (office spec §3 to §6), around its live scene: the sky behind the canvas (its
 * gradient rising from the horizon, the glow behind the hills, the stars, the moon at dawn and at night, thin clouds, a shooting
 * star now and then), the light-speed jump on the way in, the canvas, then the screen and the planet B 612 in front.
 * The HTML is placed in the frame's pixels, as in the mockup, and the frame covers the contact section.
 */
import { arrivalState, type ArrivalState } from './arrival';
import { coverFit, FRAMES, planetIn, type Fit, type FrameSpec } from './frame';
import type { Framing } from './framings';
import { takeFirstPictures } from './first-draw';
import { drawJump, jumpStars, prepareJump } from './jump';
import type { Head, OfficeScene, PictureSource } from './live';
import { MOMENTS } from './moments';
import { lastLean } from './moment-choice';
import { REACH } from './reach';
import { createScreen, type Screen } from './screen';
import { createCartels, type WallPicture } from './wall';
import { quadMatrix } from '../../lib/quad';
import { draw } from '../../lib/wall';
import { blackout } from '../../motion/blackout';
import { reachedBySwitch } from '../../motion/language';
import { rng } from './steps';
import type { Moment } from '../time';

/**
 * Leaning toward the screen while it is used: the screen's right edge comes this far (CSS px) inside the section, over
 * `LEAN_MS`, and `LEAN_BACK_DELAY` ms after the mouse has left the screen the head comes back. The lean is in the head's
 * units (the mouse leans it from −1 to 1; the desk slides `par.desk` px for each), at most `LEAN_MAX`.
 */
const LEAN_MARGIN = 72;
const LEAN_MAX = 22;
const LEAN_MS = REACH === 1 ? 1100 : 700;
const LEAN_BACK_DELAY = REACH === 1 || REACH === 6 ? 900 : 1200;
/** `?ecran=6`: how far the head follows the mouse to the left (the right goes as far as the whole screen needs). */
const FREE_LEFT = 4;
/** `?ecran=6`: where the mouse brings the head all the way to the screen (−1 to 1 across the section). */
const FREE_FULL = 0.75;
/**
 * `?ecran=6`: the head moves on a critically damped spring (rad/s), rather than the first-order damping: it starts and
 * stops softly, with no kink when its target changes (the screen taken or let go). About 0.95 s to settle.
 */
const HEAD_SPRING = 5;
/** `?ecran=6` on phones: how far each depth slides when the phone tilts, at the most (frame px, x and y). */
const TILT_PAR = { far: [1.5, 1], city: [3, 2], room: [7, 6], desk: [12, 10] } as const;
/** `?ecran=6` on phones: the tilt (degrees) that brings the head to the edge, and how fast the rest follows the hand. */
const TILT_RANGE = 18;
const TILT_REST = 0.004;

const smooth = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};

/** One step of a critically damped spring toward `target`: the new position and speed. */
function spring(x: number, v: number, target: number, seconds: number): [number, number] {
  const d = x - target;
  const c = v + HEAD_SPRING * d;
  const e = Math.exp(-HEAD_SPRING * seconds);
  return [target + (d + c * seconds) * e, (v - HEAD_SPRING * c * seconds) * e];
}
/** `?ecran=1`: how long the mouse rests on the screen before the head leans toward it. */
const LEAN_HOVER_MS = 220;
/** `?ecran=3`: the scene mirrored (the screen on the left); `?ecran=5`: how far the contact's text moves left (CSS px). */
const MIRROR = REACH === 3;
const TEXT_SHIFT = REACH === 5 ? 36 : MIRROR ? -40 : 0;

/** The screen's picture, 1280 × 800 like the 16:10 monitor. */
const SCREEN_PX = [1280, 800] as const;

export interface ViewOptions {
  moment: Moment;
  framing: Framing;
  still: boolean;
  /** The screen's template (`src/components/office/Screen.astro`), and the contact whose links it shows. */
  screen: HTMLTemplateElement | null;
  links: ParentNode;
  locale: string;
  /** Each frame's pictures, one of which it draws on each visit and each time the Recycle Bin is emptied. */
  pools: ReadonlyMap<string, readonly WallPicture[]>;
  /** The planet's name, on its label. */
  planetName: string;
  /** What a picture's link says: on the disc that follows the mouse, and in the cartel on phones. */
  linkLabel: string;
}

export interface OfficeView {
  root: HTMLElement;
  /** The arrival's state at the last frame, for the contact's text. */
  state: ArrivalState;
  update(arrival: number, now: number, delta: number): void;
  /** Whether it still moves on its own (the head catching up with the mouse). */
  busy(): boolean;
  /** Puts the head at once where it leans (for captures). */
  setHead(x: number, y: number): void;
  resize(): void;
  /** Takes the HTML away and gives back the scene under it, whole, for a later view (`src/scene/keep.ts`). */
  release(): OfficeScene;
  dispose(): void;
}

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  parent?: HTMLElement,
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  node.className = className;
  parent?.append(node);
  return node;
};

const px = (v: number): string => `${v.toFixed(1)}px`;

interface SkyStar {
  node: HTMLElement;
  op: number;
  dur: number;
  delay: number;
}

/** The sky's details, from the mockup's seeded draws (stars, then the town's windows, then the jump). */
function skyDetails(frame: FrameSpec, framing: Framing, moment: Moment, horizon: number) {
  const rand = rng(frame.seed);
  const mob = framing === 'mobile';
  const stars = [];
  for (let k = 0; k < (mob ? 7 : 11); k += 1) {
    const big = rand() < 0.3;
    const size = big ? 2.4 + rand() : 1.2 + rand() * 0.8;
    const x = frame.sky.x0 + rand() * (frame.sky.x1 - frame.sky.x0);
    const y = frame.sky.y0 + rand() * rand() * (frame.sky.y1 - frame.sky.y0);
    const op = (moment === 'aube' ? 0.55 : moment === 'nuit' ? 0.9 : 0.75) * (0.5 + rand() * 0.5);
    const dur = Math.round(2600 + rand() * 4000);
    const delay = -Math.round(rand() * 6000);
    stars.push({ x, y, size, big, op, dur, delay });
  }
  // The town's windows that lit up now and then in the layers took two draws each; the live town lights its own.
  for (let k = 0; k < (mob ? 10 : 18) * 2; k += 1) rand();
  const tint =
    moment === 'aube'
      ? ['255, 214, 220', '214, 196, 236']
      : moment === 'nuit'
        ? ['150, 165, 230', '120, 130, 200']
        : ['255, 196, 160', '232, 160, 170'];
  const clouds = (
    [
      [0.1, horizon - (mob ? 120 : 150), mob ? 210 : 420, mob ? 9 : 12, 0],
      [0.48, horizon - (mob ? 170 : 230), mob ? 160 : 300, mob ? 7 : 9, 1],
      [0.62, horizon - (mob ? 80 : 96), mob ? 180 : 360, mob ? 8 : 10, 0],
      [0.2, horizon - (mob ? 220 : 280), mob ? 120 : 240, 6, 1],
    ] as const
  ).map(([fx, y, w, h, c], i) => ({
    x: frame.sky.x0 + fx * (frame.sky.x1 - frame.sky.x0) - w * 0.3,
    y,
    w,
    h,
    blur: mob ? 3 : 4,
    op: 0.42 - i * 0.05,
    bg: `linear-gradient(90deg, rgba(${tint[c] ?? ''}, 0), rgba(${tint[c] ?? ''}, 0.9) 35%, rgba(${tint[c] ?? ''}, 0.8) 65%, rgba(${tint[c] ?? ''}, 0))`,
    dur: 90000 + i * 23000,
  }));
  return { stars, clouds, jump: jumpStars(rand, frame.jumpStars) };
}

/** The moon's seas, as the full moon shows them: left, top, width, height (% of the disc) and depth. */
const SEAS = [
  [2, 22, 42, 58, 0.5],
  [20, 10, 38, 34, 0.6],
  [46, 16, 24, 24, 0.62],
  [50, 32, 30, 28, 0.6],
  [72, 24, 18, 18, 0.62],
  [28, 54, 26, 22, 0.48],
  [62, 46, 20, 22, 0.5],
] as const;

/** The wall's last draw, within the page's document: the page in the other language shows the same pictures. */
let shown: ReadonlyMap<string, WallPicture> = new Map();
/** The office view made last: the one on screen, or the one fading in over it (`switchMoment` in journey.ts). */
let latest: OfficeView | null = null;
/** Where the head last leaned, within the page's document: the page in the other language starts there. */
const lastHead = { x: 0, y: 0, tx: 0, ty: 0 };
/**
 * Where the sky's quiet life was when the view was let go (the clouds, the stars' twinkle): the page in the other
 * language takes it up there, rather than from its start.
 */
let lifeTimes: (CSSNumberish | null)[] = [];

/** A new draw, or, in the other language, the pictures the wall showed (the same files, their labels translated). */
function firstDraw(pools: ReadonlyMap<string, readonly WallPicture[]>): Map<string, WallPicture> {
  const picks = draw(pools);
  // On a phone, the draw the loading-ahead queue made, whose files it fetched.
  const ahead = takeFirstPictures();
  if (ahead)
    for (const [frame, index] of ahead) {
      const picture = pools.get(frame)?.[index];
      if (picture) picks.set(frame, picture);
    }
  if (!reachedBySwitch()) return picks;
  for (const [frame, pool] of pools) {
    const src = shown.get(frame)?.src;
    const same = pool.find((picture) => picture.src === src);
    if (same) picks.set(frame, same);
  }
  return picks;
}

export function createOfficeView(section: HTMLElement, live: OfficeScene, options: ViewOptions): OfficeView {
  const { framing, moment } = options;
  // Its own copy: the planet comes down on screens that crop the sky's top (`planetIn`, set on each resize).
  const frame: FrameSpec = { ...FRAMES[framing], planet: [...FRAMES[framing].planet] };
  const M = MOMENTS[moment];
  const rest = live.rest;
  const horizon = rest.horizon;
  const mob = framing === 'mobile';
  const details = skyDetails(frame, framing, moment, horizon);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const calm = false;
  const headOn = !mob && !options.still && !reduce;

  const root = el('div', 'office-live');
  if (MIRROR && !mob) root.dataset.mirror = '';
  root.setAttribute('aria-hidden', 'true');
  const back = el('div', 'office-frame', root);
  root.append(live.element);
  const front = el('div', 'office-frame', root);
  [back, front].forEach((node) => {
    Object.assign(node.style, { width: px(frame.w), height: px(frame.h) });
  });

  // ---- Behind the canvas: the sky.
  const far = el('div', 'office-layer', back);
  const tilt = el('div', 'office-layer', far);
  const jumpCanvas = el('canvas', 'office-jump', tilt);
  const jumpMargin = 100;
  const jumpW = frame.w + 2 * jumpMargin;
  const jumpH = frame.h + frame.tiltSky + 2 * jumpMargin;
  Object.assign(jumpCanvas.style, {
    left: px(-jumpMargin),
    top: px(-frame.tiltSky - jumpMargin),
    width: px(jumpW),
    height: px(jumpH),
  });
  // The sky runs from the top of the rendered frame down to the horizon, under a fade from the black of space that
  // shows while the sky tilts down on the way in.
  const oy = -(Math.round(frame.h * 1.08) - frame.h) / 2;
  const L = horizon - oy;
  const skyFade = frame.tiltSky;
  const skyH = Math.round(frame.h * 1.08) + skyFade;
  const sky = el('div', 'office-sky', tilt);
  const stops = M.sky.map((c, i) => `${c} ${(skyFade + (L * i) / (M.sky.length - 1)).toFixed(1)}px`).join(', ');
  Object.assign(sky.style, {
    top: px(oy - skyFade),
    height: px(skyH),
    background: `linear-gradient(to bottom, ${M.sky[0] ?? ''}00 0px, ${stops}, ${M.sky.at(-1) ?? ''} 100%)`,
  });
  const glowR = Math.round(frame.w * 1.08) * 0.32;
  const glow = el('div', 'office-round', tilt);
  const glowRgb =
    M.glow.color
      .match(/[0-9a-f]{2}/gi)
      ?.map((h) => parseInt(h, 16))
      .join(', ') ?? '255, 220, 170';
  Object.assign(glow.style, {
    left: px(rest.glow[0] - glowR),
    top: px(horizon - glowR),
    width: px(glowR * 2),
    height: px(glowR * 2),
    background: `radial-gradient(circle, rgba(${glowRgb}, 1) 0%, rgba(${glowRgb}, 0) 70%)`,
  });
  // The setting sun's halo over the sky; the canvas screens its own twin over the hills and the town.
  const sunHalo = moment === 'crepuscule' ? el('div', 'office-round office-sun-halo', tilt) : null;
  const life = el('div', 'office-layer', tilt);
  const stars: SkyStar[] = details.stars.map((s) => {
    const node = el('span', 'office-round office-star', life);
    Object.assign(node.style, {
      left: px(s.x),
      top: px(s.y),
      width: px(s.size),
      height: px(s.size),
      opacity: String(s.op),
      boxShadow: s.big ? '0 0 6px 1px rgba(255, 255, 255, 0.35)' : 'none',
    });
    return { node, op: s.op, dur: s.dur, delay: s.delay };
  });
  if (moment !== 'crepuscule') {
    const [x, y, d] = frame.moon;
    const moonHalo = el('div', 'office-round office-moon-halo', life);
    Object.assign(moonHalo.style, { left: px(x - d * 3), top: px(y - d * 3), width: px(d * 6), height: px(d * 6) });
    const moon = el('div', 'office-round office-moon', life);
    Object.assign(moon.style, { left: px(x - d / 2), top: px(y - d / 2), width: px(d), height: px(d) });
    SEAS.forEach(([l, t, w, h, a]) => {
      const sea = el('span', 'office-round', moon);
      Object.assign(sea.style, {
        left: `${String(l)}%`,
        top: `${String(t)}%`,
        width: `${String(w)}%`,
        height: `${String(h)}%`,
        background: `radial-gradient(closest-side, rgba(128, 140, 170, ${String(a)}), rgba(128, 140, 170, 0))`,
      });
    });
  }
  const clouds = details.clouds.map((c) => {
    const node = el('div', 'office-round', life);
    Object.assign(node.style, {
      left: px(c.x),
      top: px(c.y),
      width: px(c.w),
      height: px(c.h),
      background: c.bg,
      filter: `blur(${String(c.blur)}px)`,
      opacity: String(c.op),
    });
    return { node, dur: c.dur };
  });
  const streak = (spec: FrameSpec['shoot'], className: string): HTMLElement => {
    const node = el('span', className, life);
    Object.assign(node.style, { left: px(spec.x), top: px(spec.y), width: px(spec.w) });
    return node;
  };
  const shoot = streak(frame.shoot, 'office-shoot');
  const welcome = streak(frame.welcome, 'office-welcome');
  const breath = el('div', 'office-round office-breath', tilt);

  // ---- In front of the canvas: the screen, then the planet's button.
  const screen = el('div', 'office-screen', front);
  // Emptying the Recycle Bin: the view goes dark, every frame draws a new picture, the screen a new wallpaper, and the
  // view comes back.
  const empty = (): void => {
    void blackout(async () => {
      picks = draw(options.pools, picks);
      shown = picks;
      cartels.set(picks);
      const wallpaper = desktop?.drawWallpaper();
      // The new pictures, ready before the view comes back (or after a second at most).
      await new Promise<void>((resolve) => {
        let waiting = picks.size;
        const timer = setTimeout(resolve, 1000);
        live.setPictures(sourcesOf(picks), () => {
          sized += 1;
          repaint = true;
          waiting -= 1;
          if (waiting <= 0) {
            clearTimeout(timer);
            resolve();
          }
        });
      });
      await wallpaper;
      desktop?.redrawn();
    });
  };
  const desktop: Screen | null = options.screen
    ? createScreen(options.screen, options.links, {
        mobile: mob,
        still: options.still,
        reduce,
        locale: options.locale,
        onEmpty: empty,
      })
    : null;
  if (desktop) screen.append(desktop.element);
  el('div', 'office-glare', screen);
  const cartels = createCartels(front, root, rest, framing, frame, options.linkLabel);
  const skyFront = el('div', 'office-layer', front);
  const planet = el('div', 'office-planet', skyFront);
  /** How far the planet came down from its place in the frame (`planetIn`). */
  const lowered = (): number => frame.planet[1] - FRAMES[framing].planet[1];
  const placePlanet = (): void => {
    const [x, y] = frame.planet;
    Object.assign(breath.style, { left: px(x - 16), top: px(y - 16) });
    Object.assign(planet.style, { left: px(x), top: px(y) });
  };
  placePlanet();
  const button = el('button', 'office-planet-button', planet);
  button.type = 'button';
  button.tabIndex = -1;
  // On a computer, the planet leads back to the projects around it (the journey glides there on its click).
  if (!mob) button.dataset.toProjects = '';
  const label = el('div', 'office-planet-label', planet);
  el('span', 'office-planet-line', label);
  el('span', '', label).textContent = options.planetName;
  const showLabel = (on: boolean) => () => {
    label.classList.toggle('on', on && state.ep > 0.95);
  };
  button.addEventListener('pointerenter', showLabel(true));
  button.addEventListener('pointerleave', showLabel(false));
  button.addEventListener('click', () => {
    if (mob) label.classList.toggle('on');
  });

  section.append(root);

  // ---- Quiet life, on the compositor.
  const anims: Animation[] = [];
  const sine = 'cubic-bezier(0.37, 0, 0.63, 1)';
  if (!options.still && !reduce) {
    anims.push(
      breath.animate(
        [
          { transform: 'scale(0.9)', opacity: 0.8 },
          { transform: 'scale(1.1)', opacity: 1 },
        ],
        {
          duration: 3800,
          iterations: Infinity,
          direction: 'alternate',
          easing: sine,
        },
      ),
    );
    const sh = frame.shoot;
    const turn = `rotate(${((Math.atan2(-sh.dy, -sh.dx) * 180) / Math.PI).toFixed(1)}deg)`;
    const to = `translate(${String(sh.dx)}px, ${String(sh.dy)}px) ${turn}`;
    anims.push(
      shoot.animate(
        [
          { opacity: 0, transform: `translate(0px, 0px) ${turn}`, offset: 0 },
          { opacity: 1, offset: 0.012 },
          { opacity: 0, transform: to, offset: 0.06 },
          { opacity: 0, transform: to, offset: 1 },
        ],
        { duration: 17000, delay: -9000, iterations: Infinity, easing: 'linear' },
      ),
    );
    stars.forEach((s) =>
      anims.push(
        s.node.animate([{ opacity: s.op }, { opacity: s.op * 0.3 }], {
          duration: s.dur,
          delay: s.delay,
          iterations: Infinity,
          direction: 'alternate',
          easing: sine,
        }),
      ),
    );
    clouds.forEach((c, k) =>
      anims.push(
        c.node.animate([{ transform: 'translateX(-40px)' }, { transform: 'translateX(40px)' }], {
          duration: c.dur,
          delay: -c.dur * 0.3 * k,
          iterations: Infinity,
          direction: 'alternate',
          easing: sine,
        }),
      ),
    );
  }
  if (reachedBySwitch() && lifeTimes.length === anims.length) {
    anims.forEach((a, i) => {
      a.currentTime = lifeTimes[i] ?? 0;
    });
  }
  let playing = true;
  const play = (on: boolean): void => {
    if (on === playing) return;
    playing = on;
    // After the frame: playing or pausing an animation brings the page's style up to date.
    setTimeout(() => {
      anims.forEach((a) => {
        if (playing) a.play();
        else a.pause();
      });
      // Settled now rather than by the next frame's first read.
      section.getBoundingClientRect();
    });
  };

  // ---- The head follows the mouse, damped over about half a second.
  const head: Head & { tx: number; ty: number } =
    reachedBySwitch() && headOn ? { ...lastHead } : { x: 0, y: 0, tx: 0, ty: 0 };
  let captured = false;
  /** `?ecran=6`: where the mouse last was across the section (−1 to 1), and how far the head follows it. */
  let mouseX = 0;
  let freeRight = 1;
  const freeHead = (t: number): number => (t >= 0 ? freeRight * smooth(t / FREE_FULL) : -FREE_LEFT * smooth(-t));
  /** `?ecran=6`: the head's speed on its spring. */
  const speed = { x: 0, y: 0 };
  const onMove = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse' || captured) return;
    const box = section.getBoundingClientRect();
    mouseX = Math.max(-1, Math.min(1, ((event.clientX - box.left) / box.width) * 2 - 1));
    // `?ecran=6`: while the screen is in use, the head stays on it.
    const y = Math.max(-1, Math.min(1, ((event.clientY - box.top) / box.height) * 2 - 1));
    if (REACH === 6) {
      // The head holds still, up and down too, so that nothing on the screen slips from under the mouse.
      if (!using) {
        head.tx = freeHead(mouseX);
        head.ty = y;
      }
    } else {
      head.tx = mouseX * (MIRROR ? -1 : 1);
      head.ty = y;
    }
  };
  const onLeave = (): void => {
    head.tx = 0;
    head.ty = 0;
  };
  if (headOn) {
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
  }

  // ---- `?ecran=6` on phones: the view follows the phone's tilt, as the head follows the mouse on computers. The way
  // the phone is held becomes the rest, slowly; small tremors are left out, so that a phone at rest draws nothing.
  const tiltOn = REACH === 6 && mob && !options.still && !reduce;
  let held: [number, number] | null = null;
  const onTilt = (event: DeviceOrientationEvent): void => {
    if (event.beta === null || event.gamma === null || captured) return;
    // Upright only: on its side, the axes swap.
    if (window.screen.orientation.type.startsWith('landscape')) return;
    held ??= [event.gamma, event.beta];
    held[0] += (event.gamma - held[0]) * TILT_REST;
    held[1] += (event.beta - held[1]) * TILT_REST;
    const quiet = (v: number): number => {
      const c = Math.max(-1, Math.min(1, v));
      return Math.abs(c) < 0.05 ? 0 : Math.round(c * 40) / 40;
    };
    head.tx = quiet((event.gamma - held[0]) / TILT_RANGE);
    head.ty = quiet(-(event.beta - held[1]) / TILT_RANGE);
  };
  if (tiltOn) {
    // In place: the layers and the cartels read the same depths.
    for (const depth of ['far', 'city', 'room', 'desk'] as const) {
      frame.par[depth][0] = TILT_PAR[depth][0];
      frame.par[depth][1] = TILT_PAR[depth][1];
    }
    window.addEventListener('deviceorientation', onTilt, { passive: true });
  }

  /**
   * `?ecran=6`: the text slides with the desk wherever the head goes, at one steady speed: held still within the usual
   * parallax (±1) and sliding beyond it, it seemed to start late and catch up (Grégoire's report of 7 December 2026).
   */
  const beyond = (x: number): number => (REACH === 6 ? x : 0);

  // ---- Leaning toward the screen while it is used (computers): a click on it brings the head to the right, just enough
  // for the whole screen to show, and the head comes back to face the window a moment after the mouse has left it.
  // The office made for the moment the visitor chose starts where the one it replaces leaned (`carryLean`).
  const carried = lastLean.carry ? lastLean.value : 0;
  const lean = { value: carried, from: carried, to: carried, start: 0, timer: 0 };
  const leanTo = (to: number): void => {
    if (to === lean.to) return;
    lean.from = lean.value;
    lean.to = to;
    lean.start = -1;
  };
  /** How far the head leans for the screen's right edge to come `LEAN_MARGIN` px inside the section. */
  const leanNeeded = (): number => {
    const shown = (section.clientWidth - fit.x) / fit.k;
    const target = shown - LEAN_MARGIN / fit.k;
    const rightAt = (x: number): number => Math.max(...live.screenAt({ x, y: 0 }).map(([cx]) => cx));
    // The layers' desk must still cover the section's right edge, the mouse's own lean (up to 1) included.
    const most = Math.min(LEAN_MAX, (live.bleed + frame.w - shown) / frame.par.desk[0] - 1);
    if (most <= 0 || rightAt(0) <= target) return 0;
    if (rightAt(most) > target) return most;
    // The screen's right edge moves steadily left as the head leans right: halved until it is within a tenth of a px.
    let [low, high] = [0, most];
    while (high - low > 0.01) {
      const mid = (low + high) / 2;
      if (rightAt(mid) > target) low = mid;
      else high = mid;
    }
    return high;
  };
  /** Whether the screen is in use: from a click on it until the mouse has been away from it `LEAN_BACK_DELAY` ms. */
  let using = lastLean.carry && lastLean.using;
  lastLean.carry = false;
  const onUse = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse' || !leanOn || captured || REACH === 2 || MIRROR || REACH === 4) return;
    using = true;
    clearTimeout(lean.timer);
    lean.timer = 0;
    if (REACH === 6) head.tx = freeRight;
    else leanTo(leanNeeded());
  };
  // Whether the mouse is on the screen is told by its own moves, not by the screen's enter and leave: those also fire
  // when the screen slides under a mouse at rest, the lean itself moving it.
  const awayFor = (): void => {
    if (!using || lean.timer) return;
    lean.timer = window.setTimeout(() => {
      lean.timer = 0;
      using = false;
      if (REACH === 6) head.tx = freeHead(mouseX);
      else leanTo(0);
    }, LEAN_BACK_DELAY);
  };
  let hoverTimer = 0;
  const onScreenMove = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse' || captured) return;
    if ((REACH === 1 || REACH === 6) && !using) {
      // The mouse rests on the screen a moment: the head leans, as a click did.
      const over = event.target instanceof Node && desktop?.element.contains(event.target);
      if (!over) {
        clearTimeout(hoverTimer);
        hoverTimer = 0;
      } else if (!hoverTimer && leanOn)
        hoverTimer = window.setTimeout(() => {
          hoverTimer = 0;
          onUse(event);
        }, LEAN_HOVER_MS);
      return;
    }
    if (!using) return;
    if (event.target instanceof Node && desktop?.element.contains(event.target)) {
      clearTimeout(lean.timer);
      lean.timer = 0;
    } else awayFor();
  };
  // While the screen is in use, the wheel over it stays in it: a list scrolled to its end, or no list at all, no longer
  // hands the wheel to the journey, which moved the whole site (Grégoire's report of 4 December 2026). The lists scroll
  // first (`src/scene/office/screen.ts`, on the same element).
  const onScreenWheel = (event: WheelEvent): void => {
    if (!using || event.ctrlKey) return;
    event.preventDefault();
    event.stopPropagation();
  };
  // `?ecran=1` and `?ecran=6`: the whole screen answers the mouse, its wallpaper too, so that resting on it counts.
  if ((REACH === 1 || REACH === 6) && desktop && !mob) desktop.element.dataset.reachHover = '';
  if (REACH === 4 && desktop && !mob) {
    desktop.element.dataset.reach = '4';
    // The weather says the moment the scene shows, as the clock's panel names it.
    const name = desktop.element.querySelector(`[data-moment-choice="${moment}"] .moment-name`)?.textContent;
    const weather = desktop.element.querySelector('[data-weather-name]');
    if (name && weather) weather.textContent = name;
  }
  let leanOn = false;
  const contactSection = section.closest<HTMLElement>('.contact');
  if (desktop && !mob && !options.still) {
    desktop.element.addEventListener('pointerdown', onUse);
    window.addEventListener('pointermove', onScreenMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', awayFor);
    desktop.element.addEventListener('wheel', onScreenWheel, { passive: false });
  }

  // ---- Fitting the frame to the section.
  let fit: Fit = { k: 1, x: 0, y: 0 };
  /** `?ecran=2`: the lean the head always keeps, for the whole screen to show at this format. */
  let restLean = 0;
  const resize = (): void => {
    const width = section.clientWidth;
    const height = section.clientHeight;
    fit = coverFit(frame, width, height);
    frame.planet = planetIn(FRAMES[framing], fit);
    placePlanet();
    const transform = `translate(${px(fit.x)}, ${px(fit.y)}) scale(${fit.k.toFixed(5)})`;
    back.style.transform = transform;
    front.style.transform = transform;
    live.resize(width, height, fit);
    if (REACH === 2) restLean = leanNeeded();
    if (REACH === 6) freeRight = Math.max(1, leanNeeded());
    const ratio = Math.min(2, window.devicePixelRatio || 1) * fit.k;
    jumpCanvas.width = Math.round(jumpW * ratio);
    jumpCanvas.height = Math.round(jumpH * ratio);
    drawnJump = '';
    sized += 1;
  };

  let state = arrivalState(1, frame, calm, mob);
  let drawnJump = '';
  let drawnScene = '';
  let sized = 0;
  let welcomed = false;
  let lastArrival = 1;
  // A picture that arrives once the scene is at rest needs one more draw.
  let repaint = false;
  const sourcesOf = (pictures: ReadonlyMap<string, WallPicture>): Map<string, PictureSource> =>
    new Map([...pictures].map(([id, picture]) => [id, { src: picture.src, focus: picture.focus }]));
  let picks = firstDraw(options.pools);
  shown = picks;
  cartels.set(picks);
  live.setPictures(sourcesOf(picks), () => {
    sized += 1;
    repaint = true;
  });
  const setStyle = (node: HTMLElement, property: string, value: string): void => {
    if (node.style.getPropertyValue(property) !== value) node.style.setProperty(property, value);
  };
  const jumpCtx = jumpCanvas.getContext('2d');
  prepareJump(frame);

  resize();

  const view: OfficeView = {
    root,
    get state() {
      return state;
    },
    update(arrival, now, delta) {
      state = arrivalState(arrival, frame, calm, mob);
      play(arrival > 0.01);
      // The head.
      if (REACH === 6) {
        const seconds = Math.min(64, delta) / 1000;
        [head.x, speed.x] = spring(head.x, speed.x, head.tx, seconds);
        [head.y, speed.y] = spring(head.y, speed.y, head.ty, seconds);
        if (Math.abs(head.tx - head.x) < 0.0005 && Math.abs(speed.x) < 0.002) [head.x, speed.x] = [head.tx, 0];
        if (Math.abs(head.ty - head.y) < 0.0005 && Math.abs(speed.y) < 0.002) [head.y, speed.y] = [head.ty, 0];
      } else {
        const k = 1 - Math.exp(-Math.min(64, delta) / 520);
        head.x += (head.tx - head.x) * k;
        head.y += (head.ty - head.y) * k;
        if (Math.abs(head.tx - head.x) < 0.0005) head.x = head.tx;
        if (Math.abs(head.ty - head.y) < 0.0005) head.y = head.ty;
      }
      Object.assign(lastHead, head);
      // The lean toward the screen, eased in and out, added to where the head leans.
      if (lean.value !== lean.to) {
        if (lean.start < 0) lean.start = now;
        const t = reduce ? 1 : Math.min(1, (now - lean.start) / LEAN_MS);
        const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
        lean.value = t >= 1 ? lean.to : lean.from + (lean.to - lean.from) * e;
      }
      if (latest === view) Object.assign(lastLean, { value: lean.value, using });
      const eye: Head = { x: head.x + lean.value + restLean, y: head.y };
      // The contact's text slides as far as the screen, so that it stays beside it rather than over it.
      if (contactSection)
        setStyle(
          contactSection,
          '--office-lean',
          px((lean.value + restLean + beyond(head.x)) * frame.par.desk[0] * fit.k + (mob ? 0 : TEXT_SHIFT)),
        );
      const shift = (par: readonly [number, number]): string =>
        `translate3d(${(-eye.x * par[0]).toFixed(2)}px, ${(-eye.y * par[1]).toFixed(2)}px, 0)`;
      setStyle(far, 'transform', shift(frame.par.far));
      setStyle(skyFront, 'transform', shift(frame.par.far));
      const [sx, sy] = state.jump.shake;
      setStyle(tilt, 'transform', `translate(${sx.toFixed(2)}px, ${(sy + state.tiltSkyY).toFixed(1)}px)`);
      // A planet brought down (`planetIn`) still starts the arrival where the journey left it, in the middle of the
      // screen, and rises a little less than the sky to its place.
      const lift = frame.tiltSky > 0 ? (lowered() * state.tiltSkyY) / frame.tiltSky : 0;
      setStyle(planet, 'transform', `translate(${sx.toFixed(2)}px, ${(sy + state.tiltSkyY - lift).toFixed(1)}px)`);
      setStyle(breath, 'translate', `0px ${(-lift).toFixed(1)}px`);
      // The sky rises from the horizon, like a quick sunrise.
      const yH = L + skyFade;
      const soft = 0.45 * yH;
      const yRev = yH + 40 - state.reveal * (yH + 40 + soft);
      const mask =
        state.reveal < 1
          ? `linear-gradient(to bottom, rgba(0, 0, 0, 0) ${(yRev - soft).toFixed(1)}px, #000000 ${yRev.toFixed(1)}px)`
          : 'none';
      setStyle(sky, 'mask-image', mask);
      setStyle(sky, '-webkit-mask-image', mask);
      setStyle(sky, 'opacity', state.skyOp.toFixed(3));
      setStyle(glow, 'opacity', (M.glow.strength * state.glowK).toFixed(3));
      setStyle(life, 'opacity', state.skyLifeOp.toFixed(3));
      setStyle(live.element, 'opacity', state.cityOp.toFixed(3));
      setStyle(button, 'pointer-events', arrival > 0.95 ? 'auto' : 'none');
      // The screen, the Recycle Bin and the cartels answer once the camera is at rest.
      const atRest = arrival > 0.95 && !options.still;
      // The camera leaves the desk: the head faces the window again.
      leanOn = atRest;
      if (!atRest) {
        clearTimeout(lean.timer);
        lean.timer = 0;
        if (using && REACH === 6) head.tx = freeHead(mouseX);
        using = false;
        leanTo(0);
      }
      desktop?.setLive(atRest);
      cartels.setLive(atRest);
      if (arrival <= 0.95) label.classList.remove('on');
      // The jump.
      const key = state.jump.on ? arrival.toFixed(4) : 'off';
      if (key !== drawnJump && jumpCtx) {
        drawnJump = key;
        jumpCtx.setTransform(1, 0, 0, 1, 0, 0);
        jumpCtx.clearRect(0, 0, jumpCanvas.width, jumpCanvas.height);
        if (state.jump.on) {
          const ratio = jumpCanvas.width / jumpW;
          jumpCtx.setTransform(ratio, 0, 0, ratio, jumpMargin * ratio, (frame.tiltSky + jumpMargin) * ratio);
          const [jx, jy] = frame.planet;
          drawJump(jumpCtx, details.jump, { ...frame, planet: [jx, jy - lift] }, state);
        }
      }
      setStyle(jumpCanvas, 'opacity', state.jump.on ? state.jump.opacity.toFixed(3) : '0');
      // The scene, then the screen on its corners.
      // Nothing moved: the frame drawn last still holds.
      const sceneKey = `${arrival.toFixed(5)} ${eye.x.toFixed(4)} ${eye.y.toFixed(4)} ${String(sized)}`;
      if (sceneKey !== drawnScene) {
        drawnScene = sceneKey;
        repaint = false;
        const drawn = live.draw(state, eye);
        cartels.move(eye);
        setStyle(screen, 'visibility', drawn.screenShown ? 'visible' : 'hidden');
        if (drawn.screenShown) {
          const [q0, q1, q2, q3] = drawn.placement.screen;
          // Mirrored, its left edge goes on the scene's right, for the mirror to bring it back readable.
          const corners = MIRROR ? ([q1, q0, q3, q2] as const) : drawn.placement.screen;
          setStyle(screen, 'transform', quadMatrix(SCREEN_PX[0], SCREEN_PX[1], corners));
        }
        setStyle(screen, 'opacity', drawn.opacity.desk.toFixed(3));
        if (sunHalo && drawn.sun) {
          // In the sky's layer, which moves with the far sky and the tilt: the town's own moves are made up for.
          const [x, y, r] = drawn.sun;
          const d = r * 14;
          const left = x + eye.x * frame.par.far[0] - sx - d / 2;
          const top = y + eye.y * frame.par.far[1] - sy - state.tiltSkyY - d / 2;
          setStyle(sunHalo, 'width', px(d));
          setStyle(sunHalo, 'height', px(d));
          setStyle(sunHalo, 'transform', `translate(${left.toFixed(2)}px, ${top.toFixed(2)}px)`);
          setStyle(sunHalo, 'opacity', state.cityOp.toFixed(3));
        }
      }
      // Once per visit, when the camera comes to rest at the desk, a shooting star crosses the sky.
      if (!welcomed && !options.still && !reduce && lastArrival < 0.985 && arrival >= 0.985) {
        welcomed = true;
        const w = frame.welcome;
        const turn = `rotate(${((Math.atan2(-w.dy, -w.dx) * 180) / Math.PI).toFixed(1)}deg)`;
        welcome.animate(
          [
            { opacity: 0, transform: `translate(0px, 0px) ${turn}` },
            { opacity: 1, offset: 0.1 },
            { opacity: 1, offset: 0.45 },
            { opacity: 0, transform: `translate(${String(w.dx)}px, ${String(w.dy)}px) ${turn}` },
          ],
          { duration: 1100, delay: 250, easing: 'cubic-bezier(0.25, 0.6, 0.3, 1)', fill: 'both' },
        );
      }
      lastArrival = arrival;
    },
    resize,
    busy: () => repaint || head.x !== head.tx || head.y !== head.ty || lean.value !== lean.to,
    setHead(x, y) {
      head.x = head.tx = x;
      head.y = head.ty = y;
    },
    release() {
      lifeTimes = anims.map((a) => a.currentTime);
      anims.forEach((a) => {
        a.cancel();
      });
      clearTimeout(lean.timer);
      clearTimeout(hoverTimer);
      // Let go for the office at another moment, which leans the text itself from now on, it leaves it where it is.
      if (latest === view) contactSection?.style.removeProperty('--office-lean');
      window.removeEventListener('pointermove', onScreenMove);
      desktop?.element.removeEventListener('wheel', onScreenWheel);
      document.documentElement.removeEventListener('pointerleave', awayFor);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('deviceorientation', onTilt);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      desktop?.dispose();
      cartels.dispose();
      live.element.remove();
      root.remove();
      return live;
    },
    dispose() {
      view.release().dispose();
    },
  };
  // `?capture` (the proposals' videos, recorded frame by frame without a GPU): the head and the lean set from outside.
  if (new URLSearchParams(location.search).has('capture'))
    Object.assign(window, {
      __officeFrame(x: number, y: number, leaned: number): void {
        captured = true;
        head.x = head.tx = x;
        head.y = head.ty = y;
        Object.assign(lean, { value: leaned, from: leaned, to: leaned });
        view.update(1, performance.now(), 16);
      },
      __officeLeanNeeded: (): number => leanNeeded(),
    });
  latest = view;
  return view;
}
