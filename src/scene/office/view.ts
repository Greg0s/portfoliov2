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
import { drawJump, jumpStars, prepareJump, type JumpStar } from './jump';
import { createTilt, follow, step, type Axis } from './head';
import type { Head, OfficeScene, PictureSource } from './live';
import { MOMENTS } from './moments';
import { carryingOver, lastLean } from './moment-choice';
import { createScreen, type Screen } from './screen';
import { createCartels, type WallPicture } from './wall';
import { quadMatrix } from '../../lib/quad';
import { draw } from '../../lib/wall';
import { blackout } from '../../motion/blackout';
import { reachedBySwitch } from '../../motion/language';
import { rng, smoothstep } from './steps';
import type { Moment } from '../time';

/**
 * The head toward the screen while it is used: the screen's right edge comes this far (CSS px) inside the section. The
 * head is in its own units (the mouse alone moves it from −1 to 1; the desk slides `par.desk` px for each), and goes
 * at most `LEAN_MAX`. The mouse resting `LEAN_HOVER_MS` ms on the screen takes it, and `LEAN_BACK_DELAY` ms after the
 * mouse has left it, the head follows the mouse again.
 */
const LEAN_MARGIN = 72;
const LEAN_MAX = 22;
const LEAN_HOVER_MS = 220;
const LEAN_BACK_DELAY = 900;
/** Where the time-lapse takes the setting sun, in degrees from its place: high in the sky, and set behind the hills. */
const SUN_HIGH = 5;
const SUN_LOW = -5;

/** The share of the arrival over which the journey's planet turns into its light, and back into the planet. */
const LIGHT_IN = 0.12;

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
  /** The moment it shows. */
  moment: Moment;
  /** The arrival's state at the last frame, for the contact's text. */
  state: ArrivalState;
  /**
   * Draws the arrival at `arrival`. `journeyPlanet` is where the journey draws its own planet, in px of the section:
   * the light starts from it on the way in, and comes back onto it on the way out.
   */
  update(arrival: number, now: number, delta: number, journeyPlanet?: readonly [number, number]): void;
  /** Whether it still moves on its own (the head catching up with the mouse). */
  busy(): boolean;
  /** Puts the head at once where it leans (for captures). */
  setHead(x: number, y: number): void;
  resize(): void;
  /** Takes the HTML away and gives back the scene under it, whole, for a later view (`src/scene/keep.ts`). */
  release(): OfficeScene;
  dispose(): void;
  /**
   * The time-lapse into this moment (office spec §6): over `ms`, the sky's body comes to its place, as the moon rises
   * from the town at night, the sun's glow rises from the horizon at dawn, and the sun comes down to its place at dusk.
   */
  playIn(ms: number, from: Moment): void;
  /**
   * The time-lapse out of this moment, toward `next`: the sun or the moon sets behind the hills over the first part of
   * `ms`, or, from night to dawn, the moon glides on toward its place at dawn.
   */
  playOut(ms: number, next: Moment): void;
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

/** A twinkling star as the seeded draws place it, in px of the frame, its animation's duration and delay in ms. */
interface SeededStar {
  x: number;
  y: number;
  size: number;
  big: boolean;
  op: number;
  dur: number;
  delay: number;
}

/** A drifting cloud: a soft gradient band, in px of the frame, with its CSS animation's duration in ms. */
interface SkyCloud {
  x: number;
  y: number;
  w: number;
  h: number;
  blur: number;
  op: number;
  bg: string;
  dur: number;
}

interface SkyDetails {
  stars: SeededStar[];
  clouds: SkyCloud[];
  jump: JumpStar[];
}

/** The sky's details, from the mockup's seeded draws (stars, then the town's windows, then the jump). */
function skyDetails(frame: FrameSpec, framing: Framing, moment: Moment, horizon: number): SkyDetails {
  const rand = rng(frame.seed);
  const isMobile = framing === 'mobile';
  const stars: SeededStar[] = [];
  for (let k = 0; k < (isMobile ? 7 : 11); k += 1) {
    const isBig = rand() < 0.3;
    const size = isBig ? 2.4 + rand() : 1.2 + rand() * 0.8;
    const x = frame.sky.x0 + rand() * (frame.sky.x1 - frame.sky.x0);
    const y = frame.sky.y0 + rand() * rand() * (frame.sky.y1 - frame.sky.y0);
    const op = (moment === 'aube' ? 0.55 : moment === 'nuit' ? 0.9 : 0.75) * (0.5 + rand() * 0.5);
    const dur = Math.round(2600 + rand() * 4000);
    const delay = -Math.round(rand() * 6000);
    stars.push({ x, y, size, big: isBig, op, dur, delay });
  }
  // The town's windows that lit up now and then in the layers took two draws each; the live town lights its own.
  for (let k = 0; k < (isMobile ? 10 : 18) * 2; k += 1) rand();
  const tint =
    moment === 'aube'
      ? ['255, 214, 220', '214, 196, 236']
      : moment === 'nuit'
        ? ['150, 165, 230', '120, 130, 200']
        : ['255, 196, 160', '232, 160, 170'];
  const clouds = (
    [
      [0.1, horizon - (isMobile ? 120 : 150), isMobile ? 210 : 420, isMobile ? 9 : 12, 0],
      [0.48, horizon - (isMobile ? 170 : 230), isMobile ? 160 : 300, isMobile ? 7 : 9, 1],
      [0.62, horizon - (isMobile ? 80 : 96), isMobile ? 180 : 360, isMobile ? 8 : 10, 0],
      [0.2, horizon - (isMobile ? 220 : 280), isMobile ? 120 : 240, 6, 1],
    ] as const
  ).map(([fx, y, w, h, c], i) => ({
    x: frame.sky.x0 + fx * (frame.sky.x1 - frame.sky.x0) - w * 0.3,
    y,
    w,
    h,
    blur: isMobile ? 3 : 4,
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
/**
 * Where the head last was, within the page's document: the page in the other language starts there, and so does the
 * office made for another moment.
 */
const lastHead = { x: { at: 0, speed: 0, to: 0 }, y: { at: 0, speed: 0, to: 0 } };

/** The browser's own ask before a page reads the phone's tilt (`DeviceOrientationEvent.requestPermission`). */
type TiltAsk = () => Promise<PermissionState>;
/** The phone's tilt, within the page's document: whether it has been read yet, and whether the visitor was asked. */
const tiltSeen = { read: false, asked: false };
/**
 * Asks the browser for the phone's tilt, once per page, where it asks the visitor first: Safari, which sends nothing
 * until allowed, and allows the ask only on a tap. Chrome has the ask too, but sends the tilt without it.
 */
function askTilt(): void {
  if (tiltSeen.read || tiltSeen.asked || typeof DeviceOrientationEvent === 'undefined') return;
  const ask = (DeviceOrientationEvent as unknown as { requestPermission?: TiltAsk }).requestPermission;
  if (typeof ask !== 'function') return;
  tiltSeen.asked = true;
  // Refused, or turned off in the settings: no tilt for this page, and nothing else changes.
  ask.call(DeviceOrientationEvent).catch(() => undefined);
}

/**
 * How long the sky's quiet life had played when the view was let go (the clouds, the stars' twinkle): the page in the other
 * language takes it up there, rather than from its start.
 */
let lifeTime = 0;

/** The shooting star crosses the sky every so many ms, the first time from this point of its round, over this share. */
const SHOOT_EVERY = 17000;
const SHOOT_FROM = 9000;
const SHOOT_CROSSING = 0.06;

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
  // In the other language, or at another moment of the day, the wall keeps the pictures it showed.
  if (!reachedBySwitch() && !carryingOver()) return picks;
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
  const isMobile = framing === 'mobile';
  const details = skyDetails(frame, framing, moment, horizon);
  const shouldReduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The calm arrival (no jump, no move) is never asked for here: the office always plays its jump.
  const isCalm = false;
  const isHeadOn = !isMobile && !options.still && !shouldReduceMotion;

  const root = el('div', 'office-live');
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
  // The moon and its halo, which the time-lapse moves together (`playIn`, `playOut`).
  const bodies: HTMLElement[] = [];
  const moonAt = (at: Moment): [number, number] => (at === 'aube' ? frame.moonDawn : [frame.moon[0], frame.moon[1]]);
  const moveMoon = (keyframes: Keyframe[], timing: KeyframeAnimationOptions): void => {
    for (const node of bodies) node.animate(keyframes, timing);
  };
  if (moment !== 'crepuscule') {
    const [, , d] = frame.moon;
    const [x, y] = moonAt(moment);
    const moonHalo = el('div', 'office-round office-moon-halo', life);
    bodies.push(moonHalo);
    Object.assign(moonHalo.style, { left: px(x - d * 3), top: px(y - d * 3), width: px(d * 6), height: px(d * 6) });
    const moon = el('div', 'office-round office-moon', life);
    bodies.push(moon);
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
  // The planet's light: its place and its fade on the light, its breath inside.
  const light = el('div', 'office-light', tilt);
  const breath = el('div', 'office-round office-breath', light);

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
          shouldRepaint = true;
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
        mobile: isMobile,
        still: options.still,
        reduce: shouldReduceMotion,
        locale: options.locale,
        onEmpty: empty,
      })
    : null;
  if (desktop) screen.append(desktop.element);
  el('div', 'office-glare', screen);
  const cartels = createCartels(front, root, rest, framing, frame, options.linkLabel);
  const skyFront = el('div', 'office-layer', front);
  const planet = el('div', 'office-planet', skyFront);
  const placePlanet = (): void => {
    const [x, y] = frame.planet;
    for (const node of [light, planet]) Object.assign(node.style, { left: px(x), top: px(y) });
  };
  placePlanet();
  const button = el('button', 'office-planet-button', planet);
  button.type = 'button';
  button.tabIndex = -1;
  // On a computer, the planet leads back to the projects around it (the journey glides there on its click).
  if (!isMobile) button.dataset.toProjects = '';
  const label = el('div', 'office-planet-label', planet);
  el('span', 'office-planet-line', label);
  el('span', '', label).textContent = options.planetName;
  const showLabel = (on: boolean) => () => {
    label.classList.toggle('on', on && state.ep > 0.95);
  };
  button.addEventListener('pointerenter', showLabel(true));
  button.addEventListener('pointerleave', showLabel(false));
  button.addEventListener('click', () => {
    if (isMobile) label.classList.toggle('on');
  });

  section.append(root);

  // ---- Quiet life: drawn with the office, 20 times a second at rest (`AMBIENT_FRAME`). Playing on their own, these
  // animations had the browser recompose the whole screen at every frame of it, for motions of a px per second.
  const anims: Animation[] = [];
  const sine = 'cubic-bezier(0.37, 0, 0.63, 1)';
  if (!options.still && !shouldReduceMotion) {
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
          { opacity: 0, transform: to, offset: SHOOT_CROSSING },
          { opacity: 0, transform: to, offset: 1 },
        ],
        { duration: SHOOT_EVERY, delay: -SHOOT_FROM, iterations: Infinity, easing: 'linear' },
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
  /** How long the quiet life has played, in ms. */
  let lived = reachedBySwitch() ? lifeTime : 0;
  anims.forEach((a) => {
    a.pause();
    a.currentTime = lived;
  });
  const liveOn = (delta: number): void => {
    if (delta <= 0) return;
    lived += delta;
    for (const a of anims) a.currentTime = lived;
  };
  /** Whether the shooting star crosses the sky: too fast to be drawn at the resting pace. */
  const isShooting = (): boolean =>
    anims.length > 0 && (lived + SHOOT_FROM) % SHOOT_EVERY < SHOOT_EVERY * SHOOT_CROSSING;

  // ---- The head (computers): it follows the mouse across the whole scene, as if the visitor moved their head
  // (Grégoire's idea of 7 December 2026). Toward the screen, it goes just as far as the whole screen needs to show;
  // while the screen is used, it holds still on it. On a spring (`head.ts`), so that it starts and stops softly, with
  // no kink when its target changes. The office made for the moment the visitor chose starts where the one it replaces
  // was (`carryOver`), and so does the page in the other language.
  const isCarried = (reachedBySwitch() && isHeadOn) || carryingOver();
  const head: { x: Axis; y: Axis } = isCarried
    ? { x: { ...lastHead.x }, y: { ...lastHead.y } }
    : { x: { at: 0, speed: 0, to: 0 }, y: { at: 0, speed: 0, to: 0 } };
  /** Where the mouse last was across the section, from −1 to 1. */
  let mouseX = 0;
  /** How far the head goes toward the screen: just far enough for the whole screen to show (set on each resize). */
  let toScreen = 1;
  const across = (at: number, from: number, size: number): number =>
    Math.max(-1, Math.min(1, ((at - from) / size) * 2 - 1));
  const onMove = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse') return;
    const box = section.getBoundingClientRect();
    mouseX = across(event.clientX, box.left, box.width);
    // On the screen in use, the head holds still, up and down too: nothing slips from under the mouse.
    if (isUsing) return;
    head.x.to = follow(mouseX, toScreen);
    head.y.to = across(event.clientY, box.top, box.height);
  };
  const onLeave = (): void => {
    mouseX = 0;
    if (isUsing) return;
    head.x.to = 0;
    head.y.to = 0;
  };
  if (isHeadOn) {
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
  }

  // ---- Using the screen (computers): the mouse resting on it a moment, or a click on it, brings the head all the way
  // to it and holds it there; `LEAN_BACK_DELAY` ms after the mouse has left the screen, the head follows the mouse again.
  // With "reduce motion", the head does not follow the mouse, and goes to the screen and back at once.
  let isUsing = carryingOver() && lastLean.using;
  const timers = { hover: 0, back: 0 };
  const stop = (name: keyof typeof timers): void => {
    clearTimeout(timers[name]);
    timers[name] = 0;
  };
  const useScreen = (): void => {
    stop('hover');
    stop('back');
    isUsing = true;
    head.x.to = toScreen;
  };
  const leaveScreen = (): void => {
    isUsing = false;
    head.x.to = follow(mouseX, toScreen);
  };
  /** How far the head goes for the screen's right edge to come `LEAN_MARGIN` px inside the section. */
  const leanNeeded = (): number => {
    const shown = (section.clientWidth - fit.x) / fit.k;
    const target = shown - LEAN_MARGIN / fit.k;
    const rightAt = (x: number): number => Math.max(...live.screenAt({ x, y: 0 }).map(([cx]) => cx));
    // The layers' desk must still cover the section's right edge.
    const most = Math.min(LEAN_MAX, (live.bleed + frame.w - shown) / frame.par.desk[0]);
    if (most <= 0 || rightAt(0) <= target) return 0;
    if (rightAt(most) > target) return most;
    // The screen's right edge moves steadily left as the head goes right: halved until it is within a tenth of a px.
    let [low, high] = [0, most];
    while (high - low > 0.01) {
      const mid = (low + high) / 2;
      if (rightAt(mid) > target) low = mid;
      else high = mid;
    }
    return high;
  };
  const onUse = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && isScreenOn) useScreen();
  };
  // Whether the mouse is on the screen is told by its own moves, not by the screen's enter and leave: those also fire
  // when the screen slides under a mouse at rest, the head itself moving it.
  const onScreenMove = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse' || !isScreenOn) return;
    if (event.target instanceof Node && desktop?.element.contains(event.target)) {
      stop('back');
      if (!isUsing && !timers.hover) timers.hover = window.setTimeout(useScreen, LEAN_HOVER_MS);
      return;
    }
    stop('hover');
    if (isUsing && !timers.back) timers.back = window.setTimeout(leaveScreen, LEAN_BACK_DELAY);
  };
  const onPageLeave = (): void => {
    stop('hover');
    if (isUsing && !timers.back) timers.back = window.setTimeout(leaveScreen, LEAN_BACK_DELAY);
  };
  // While the screen is in use, the wheel over one of its windows stays in it: a list scrolled to its end, or no list at
  // all, no longer hands the wheel to the journey, which moved the whole site (Grégoire's report of 4 December 2026).
  // Over the wallpaper or the taskbar, the wheel still scrolls the site: the mouse resting there on its way takes the
  // screen too. The lists scroll first (`src/scene/office/screen.ts`, on the same element).
  const onScreenWheel = (event: WheelEvent): void => {
    if (!isUsing || event.ctrlKey) return;
    if (!(event.target instanceof Element) || !event.target.closest('[data-win], [data-firefox], [data-mail]')) return;
    event.preventDefault();
    event.stopPropagation();
  };
  let isScreenOn = false;
  const contactSection = section.closest<HTMLElement>('.contact');
  if (desktop && !isMobile && !options.still) {
    // The whole screen answers the mouse, its wallpaper too, so that resting anywhere on it counts.
    desktop.element.dataset.screenHover = '';
    desktop.element.addEventListener('pointerdown', onUse);
    window.addEventListener('pointermove', onScreenMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPageLeave);
    desktop.element.addEventListener('wheel', onScreenWheel, { passive: false });
  }

  // ---- The head on phones: it follows the phone's tilt, as it follows the mouse on computers. The way the phone is
  // held becomes the rest, slowly, and tremors are left out, so that a phone at rest draws nothing (`createTilt`).
  // Upright only: on its side, the axes swap. Safari asks the visitor first, which it allows only on a tap: the first
  // tap on the scene asks, where no tilt came yet (`askTilt`).
  const readTilt = createTilt();
  const landscape = window.matchMedia('(orientation: landscape)');
  const onTilt = (event: DeviceOrientationEvent): void => {
    if (event.beta === null || event.gamma === null) return;
    tiltSeen.read = true;
    if (!landscape.matches) [head.x.to, head.y.to] = readTilt(event.gamma, event.beta);
  };
  const isTiltOn = isMobile && !options.still && !shouldReduceMotion;
  const tapTarget = contactSection ?? section;
  const onTap = (event: MouseEvent): void => {
    // A link or a button does its own job: the next tap on the scene asks.
    if (event.target instanceof Element && event.target.closest('a, button')) return;
    tapTarget.removeEventListener('click', onTap);
    askTilt();
  };
  if (isTiltOn) {
    window.addEventListener('deviceorientation', onTilt);
    tapTarget.addEventListener('click', onTap);
  }

  // ---- Fitting the frame to the section.
  let fit: Fit = { k: 1, x: 0, y: 0 };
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
    // The head goes toward the screen at least as far as the mouse alone took it.
    toScreen = Math.max(1, leanNeeded());
    if (isUsing) head.x.to = toScreen;
    else if (isHeadOn) head.x.to = follow(mouseX, toScreen);
    const ratio = Math.min(2, window.devicePixelRatio || 1) * fit.k;
    jumpCanvas.width = Math.round(jumpW * ratio);
    jumpCanvas.height = Math.round(jumpH * ratio);
    drawnJump = '';
    sized += 1;
  };

  let state = arrivalState(1, frame, isCalm, isMobile);
  let drawnJump = '';
  let drawnScene = '';
  // The sun of the time-lapse: where it is, in degrees above its place, and where it goes.
  let sunLift = 0;
  let sunMove: { from: number; to: number; start: number; ms: number; ease: (t: number) => number } | null = null;
  let sized = 0;
  let isWelcomed = false;
  let lastArrival = 1;
  // A picture that arrives once the scene is at rest needs one more draw.
  let shouldRepaint = false;
  const sourcesOf = (pictures: ReadonlyMap<string, WallPicture>): Map<string, PictureSource> =>
    new Map([...pictures].map(([id, picture]) => [id, { src: picture.src, focus: picture.focus }]));
  let picks = firstDraw(options.pools);
  shown = picks;
  cartels.set(picks);
  live.setPictures(sourcesOf(picks), () => {
    sized += 1;
    shouldRepaint = true;
  });
  const setStyle = (node: HTMLElement, property: string, value: string): void => {
    if (node.style.getPropertyValue(property) !== value) node.style.setProperty(property, value);
  };
  const jumpCtx = jumpCanvas.getContext('2d');
  prepareJump(frame);

  resize();

  const view: OfficeView = {
    moment,
    root,
    get state() {
      return state;
    },
    update(arrival, now, delta, journeyPlanet) {
      state = arrivalState(arrival, frame, isCalm, isMobile);
      if (arrival > 0.01) liveOn(delta);
      // The head, on its spring; with "reduce motion", at once.
      for (const axis of [head.x, head.y]) {
        if (shouldReduceMotion) Object.assign(axis, { at: axis.to, speed: 0 });
        else step(axis, Math.min(64, delta) / 1000);
      }
      if (latest === view) {
        lastHead.x = { ...head.x };
        lastHead.y = { ...head.y };
        lastLean.using = isUsing;
      }
      const eye: Head = { x: head.x.at, y: head.y.at };
      // The contact's text slides with the desk, wherever the head goes and at its speed, so that it stays beside the
      // screen rather than over it. Held still within the mouse's usual reach and sliding beyond it, it seemed to start
      // late and catch up (Grégoire's report of 7 December 2026).
      if (contactSection) setStyle(contactSection, '--office-lean', px(eye.x * frame.par.desk[0] * fit.k));
      const shift = (par: readonly [number, number]): string =>
        `translate3d(${(-eye.x * par[0]).toFixed(2)}px, ${(-eye.y * par[1]).toFixed(2)}px, 0)`;
      setStyle(far, 'transform', shift(frame.par.far));
      setStyle(skyFront, 'transform', shift(frame.par.far));
      const [sx, sy] = state.jump.shake;
      setStyle(tilt, 'transform', `translate(${sx.toFixed(2)}px, ${(sy + state.tiltSkyY).toFixed(1)}px)`);
      // The planet's light and the jump around it start on the journey's own planet, wherever the screen's size, its
      // drift and the mouse put it, and leave it for their place in the sky as the sky comes down. On the way back, the
      // light so ends on the planet the camera then closes in on (Grégoire's report of 29 December 2026).
      const down = frame.tiltSky > 0 ? state.tiltSkyY / frame.tiltSky : 0;
      const [restX, restY] = frame.planet;
      const [fromX, fromY] = journeyPlanet
        ? [
            (journeyPlanet[0] - fit.x) / fit.k + eye.x * frame.par.far[0],
            (journeyPlanet[1] - fit.y) / fit.k + eye.y * frame.par.far[1],
          ]
        : [FRAMES[framing].planet[0], FRAMES[framing].planet[1] + frame.tiltSky];
      const awayX = (fromX - restX) * down;
      const awayY = (fromY - restY) * down;
      setStyle(planet, 'transform', `translate(${(sx + awayX).toFixed(2)}px, ${(sy + awayY).toFixed(2)}px)`);
      // In the sky's layer, which comes down on its own: only what differs from the sky's move.
      const slideY = awayY - state.tiltSkyY;
      const slide = `translate(${awayX.toFixed(2)}px, ${slideY.toFixed(2)}px)`;
      setStyle(light, 'transform', slide);
      // The sky's stars, moon and clouds go with it: on its own, the light drifted among them while the camera entered
      // the room (Grégoire's report of 30 December 2026).
      setStyle(life, 'transform', slide);
      setStyle(light, 'opacity', smoothstep(0, LIGHT_IN, arrival).toFixed(3));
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
      const isAtRest = arrival > 0.95 && !options.still;
      // The camera leaves the desk: the screen is no longer in use, and the head follows the mouse again.
      isScreenOn = isAtRest;
      if (!isAtRest) {
        stop('hover');
        stop('back');
        if (isUsing) leaveScreen();
      }
      desktop?.setLive(isAtRest);
      cartels.setLive(isAtRest);
      if (arrival <= 0.95) label.classList.remove('on');
      // The jump.
      const key = state.jump.on ? `${arrival.toFixed(4)} ${awayX.toFixed(0)} ${awayY.toFixed(0)}` : 'off';
      if (key !== drawnJump && jumpCtx) {
        drawnJump = key;
        jumpCtx.setTransform(1, 0, 0, 1, 0, 0);
        jumpCtx.clearRect(0, 0, jumpCanvas.width, jumpCanvas.height);
        if (state.jump.on) {
          const ratio = jumpCanvas.width / jumpW;
          jumpCtx.setTransform(ratio, 0, 0, ratio, jumpMargin * ratio, (frame.tiltSky + jumpMargin) * ratio);
          drawJump(jumpCtx, details.jump, { ...frame, planet: [restX + awayX, restY + slideY] }, state);
        }
      }
      setStyle(jumpCanvas, 'opacity', state.jump.on ? state.jump.opacity.toFixed(3) : '0');
      // The sun of the time-lapse.
      if (sunMove) {
        if (sunMove.start < 0) sunMove.start = now;
        const t = Math.min(1, (now - sunMove.start) / sunMove.ms);
        const lift = sunMove.from + (sunMove.to - sunMove.from) * sunMove.ease(t);
        if (t >= 1) sunMove = null;
        if (lift !== sunLift) {
          sunLift = lift;
          live.setSun(lift);
        }
      }
      // The scene, then the screen on its corners.
      // Nothing moved: the frame drawn last still holds.
      const sceneKey = `${arrival.toFixed(5)} ${eye.x.toFixed(4)} ${eye.y.toFixed(4)} ${String(sized)} ${sunLift.toFixed(4)}`;
      if (sceneKey !== drawnScene) {
        drawnScene = sceneKey;
        shouldRepaint = false;
        const drawn = live.draw(state, eye);
        cartels.move(eye);
        setStyle(screen, 'visibility', drawn.screenShown ? 'visible' : 'hidden');
        if (drawn.screenShown) {
          setStyle(screen, 'transform', quadMatrix(SCREEN_PX[0], SCREEN_PX[1], drawn.placement.screen));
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
      if (!isWelcomed && !options.still && !shouldReduceMotion && lastArrival < 0.985 && arrival >= 0.985) {
        isWelcomed = true;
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
    busy: () =>
      shouldRepaint ||
      sunMove !== null ||
      isShooting() ||
      [head.x, head.y].some((axis) => axis.at !== axis.to || axis.speed !== 0),
    setHead(x, y) {
      head.x = { at: x, speed: 0, to: x };
      head.y = { at: y, speed: 0, to: y };
    },
    release() {
      lifeTime = lived;
      anims.forEach((a) => {
        a.cancel();
      });
      stop('hover');
      stop('back');
      // Let go for the office at another moment, which leans the text itself from now on, it leaves it where it is.
      if (latest === view) contactSection?.style.removeProperty('--office-lean');
      window.removeEventListener('pointermove', onScreenMove);
      desktop?.element.removeEventListener('wheel', onScreenWheel);
      document.documentElement.removeEventListener('pointerleave', onPageLeave);
      window.removeEventListener('deviceorientation', onTilt);
      tapTarget.removeEventListener('click', onTap);
      window.removeEventListener('pointermove', onMove);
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
    playIn(ms, from) {
      const ease = 'cubic-bezier(0.45, 0, 0.25, 1)';
      if (moment !== 'crepuscule') {
        const [x, y] = moonAt(moment);
        if (moment === 'aube' && from === 'nuit') {
          // Still in the sky: it glides on from where it was at night, as the night's own moon does under the sweep.
          const [nx, ny] = moonAt('nuit');
          moveMoon([{ transform: `translate(${px(nx - x)}, ${px(ny - y)})` }, { transform: 'none' }], {
            duration: ms,
            easing: ease,
          });
        } else {
          // It rises from behind the town, on an arc toward its place; after the day (from dawn), once the former
          // moon has set.
          const drop = horizon - y + 60;
          const isAfterDay = moment === 'nuit' && from === 'aube';
          moveMoon(
            [
              { transform: `translate(${px(drop * 0.9)}, ${px(drop)})` },
              { transform: `translate(${px(drop * 0.3)}, ${px(drop * 0.25)})`, offset: 0.6 },
              { transform: 'none' },
            ],
            {
              duration: isAfterDay ? ms * 0.55 : ms,
              delay: isAfterDay ? ms * 0.45 : 0,
              easing: ease,
              fill: 'backwards',
            },
          );
        }
      }
      if (moment !== 'nuit') {
        // The sun's glow: up from the horizon at dawn, down to it at dusk.
        const shift = (moment === 'aube' ? 1 : -1) * glowR * 0.9;
        // No opacity at the end: it comes to the glow's own, whatever the moment's strength. Ending at 1, the sky
        // behind the text dimmed at once when the time-lapse was over (Grégoire's report of 29 December 2026).
        glow.animate(
          [
            { transform: `translateY(${px(shift)})`, opacity: 0.2 * M.glow.strength, offset: 0 },
            { transform: 'none', offset: 1 },
          ],
          { duration: ms, easing: ease },
        );
      }
      if (moment === 'crepuscule') {
        // The sun comes down from higher in the sky, slowing as it reaches its place.
        sunMove = { from: SUN_HIGH, to: 0, start: -1, ms, ease: (t) => 1 - (1 - t) ** 3 };
        sunLift = SUN_HIGH;
        live.setSun(SUN_HIGH);
      }
      // Each star comes to its twinkle where it is by then, rather than to its full light.
      for (const star of stars)
        star.node.animate([{ opacity: 0, offset: 0 }], {
          duration: ms,
          easing: ease,
          delay: Math.random() * ms * 0.4,
          fill: 'backwards',
        });
    },
    playOut(ms, next) {
      // Gone before the next moment's sweep reaches the horizon.
      if (moment === 'crepuscule') {
        sunMove = { from: sunLift, to: SUN_LOW, start: -1, ms: ms * 0.55, ease: (t) => t * t };
        return;
      }
      const [x, y] = moonAt(moment);
      if (moment === 'nuit' && next === 'aube') {
        // Toward its place at dawn, as the dawn's own moon does, so that the sweep finds them together.
        const [dx, dy] = moonAt('aube');
        moveMoon([{ transform: 'none' }, { transform: `translate(${px(dx - x)}, ${px(dy - y)})` }], {
          duration: ms,
          easing: 'cubic-bezier(0.45, 0, 0.25, 1)',
          fill: 'forwards',
        });
        return;
      }
      // It sets behind the town, on the arc it rose on, before the sweep reaches it.
      const drop = horizon - y + 60;
      moveMoon(
        [
          { transform: 'none' },
          { transform: `translate(${px(-drop * 0.3)}, ${px(drop * 0.25)})`, offset: 0.4 },
          { transform: `translate(${px(-drop * 0.9)}, ${px(drop)})` },
        ],
        { duration: ms * 0.55, easing: 'cubic-bezier(0.5, 0, 0.75, 0.4)', fill: 'forwards' },
      );
    },
  };
  // Taken over: the next office made draws afresh.
  lastLean.carry = false;
  latest = view;
  return view;
}
