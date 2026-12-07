/**
 * Swiping from one case study to the next on a touch screen (main spec §5.4, decided on 2 November 2026). A finger
 * moving sideways takes the page with it, the neighbour's page coming in from the edge, as if the case studies lay side
 * by side (both neighbours loaded once the page is idle, their name standing in until then); let go far enough, or quickly enough, the page goes on sliding there (slide.ts), round the ring, else it
 * springs back. A finger moving up or down scrolls, as ever. On the first two case studies a visitor opens on a touch
 * screen, until a first swipe, the page leans once toward the next one, showing its name: the hint that it is there.
 */
import { prefetch } from 'astro:prefetch';
import { navigate } from 'astro:transitions/client';
import { prefersReducedMotion } from './reducedMotion';
import { dragDots, draggedDots, dropDots, settleDots } from './dots';
import { handOver, isSliding } from './slide';
import type { Side } from '../lib/ring';

/** How far a finger moves before the gesture is read as sideways or not. */
const SLOP = 14;
/**
 * How much more across than up or down a finger must go to swipe: within about 35° of the horizontal. A thumb scrolling
 * often sets off a little sideways; read as a swipe, it changed the case study (seen on a Pixel 9, 16 November 2026).
 */
const ACROSS = 1.4;
/** Let go beyond this share of the screen's width, the swipe leads to the neighbour. */
const COMMIT = 0.25;
/** Or quicker than this, in pixels per millisecond, once past `FLICK_MIN`. */
const FLICK = 0.4;
const FLICK_MIN = 48;
const SPRING_MS = 360;
const SPRING_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
/** How long the swipe waits for the neighbour's cover, so that its page slides in with it. */
const COVER_WAIT_MS = 250;
/** The hint: how far the page leans, how long it takes, when it starts, and on how many case studies. */
const NUDGE_PX = 56;
const NUDGE_MS = 1400;
const NUDGE_DELAY_MS = 1600;
const NUDGES = 2;
const STORE = { nudges: 'portfolio:swipe-hints', swiped: 'portfolio:swiped' };

interface Gesture {
  id: number;
  x: number;
  y: number;
  dragging: boolean;
  /** The finger's recent positions, for its speed when it lets go. */
  samples: { x: number; t: number }[];
}

let isReady = false;
let gesture: Gesture | null = null;
let offset = 0;
let isLeaving = false;
let nudgeTimer = 0;
/** Whether the swipe holds the page's scrolling (`holdScroll`). */
let isHolding = false;

const onCaseStudy = (): boolean => document.querySelector('[data-case-slug]') !== null;
const touchScreen = (): boolean => matchMedia('(pointer: coarse)').matches;

/** What moves with the finger: the page and its footer; the header stays. */
function moving(): HTMLElement[] {
  return [document.querySelector<HTMLElement>('main'), document.querySelector<HTMLElement>('.case-footer')].filter(
    (element): element is HTMLElement => element !== null,
  );
}

function peek(side: Side): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-peek="${side}"]`);
}

const width = (): number => document.documentElement.clientWidth;

const filled = (element: HTMLElement): boolean => element.hasAttribute('data-filled');

/** How much of a neighbour shows: its page, whole, once loaded; else its name, coming in as the page goes. */
function shown(element: HTMLElement, revealed: number): number {
  return filled(element) ? 1 : Math.min(1, Math.max(0, revealed / (width() * COMMIT)));
}

/** Puts the page `x` pixels sideways, and the neighbour it reveals beside it. */
function place(x: number): void {
  offset = x;
  const transform = x === 0 ? '' : `translateX(${String(x)}px)`;
  for (const element of moving()) element.style.transform = transform;
  for (const side of ['previous', 'next'] as const) {
    const element = peek(side);
    if (!element) continue;
    const revealed = side === 'next' ? -x : x;
    element.style.transform = transform;
    element.style.opacity = String(shown(element, revealed));
    element.toggleAttribute('data-armed', revealed >= width() * COMMIT);
  }
}

/**
 * While the page moves sideways, it does not scroll: Firefox, which may have started scrolling a swipe drawn a little
 * slanted, stops there.
 */
function holdScroll(on: boolean): void {
  if (on === isHolding) return;
  isHolding = on;
  if (on) document.documentElement.style.overflow = 'hidden';
  else document.documentElement.style.removeProperty('overflow');
}

/** Brings the page back into place. */
function springBack(): void {
  holdScroll(false);
  const from = offset;
  place(0);
  settleDots(SPRING_MS);
  if (from === 0) return;
  const frames = [{ transform: `translateX(${String(from)}px)` }, { transform: 'none' }];
  for (const element of moving()) element.animate(frames, { duration: SPRING_MS, easing: SPRING_EASE });
  for (const side of ['previous', 'next'] as const) {
    const element = peek(side);
    const revealed = side === 'next' ? -from : from;
    if (!element || revealed <= 0) continue;
    element.animate(
      [
        { transform: `translateX(${String(from)}px)`, opacity: shown(element, revealed) },
        { transform: 'none', opacity: filled(element) ? 1 : 0 },
      ],
      { duration: SPRING_MS, easing: SPRING_EASE },
    );
  }
}

function remember(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Without storage, the hint may come again: no harm.
  }
}

function recall(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Starts loading the neighbour's page and cover, so that it slides in whole. Resolves once the cover is ready. */
function warm(side: Side): Promise<void> {
  const element = peek(side);
  const href = element?.dataset.href;
  if (!element || !href) return Promise.resolve();
  prefetch(href, { ignoreSlowConnection: true });
  const image = new Image();
  image.sizes = '100vw';
  image.srcset = element.dataset.srcset ?? '';
  image.src = element.dataset.src ?? '';
  return image.decode().catch(() => undefined);
}

/** The neighbour's page holds still, as it will once slid in: no entrance, no twinkling. */
const STILL =
  ':host { display: block; } *, *::before, *::after { animation: none !important; transition: none !important; }';

/**
 * Lays the neighbour's page on `side` in its peek, as it opens at its top: fetched, its content copied without what
 * would act (scripts, ids, the marks the scripts and the view transitions look for), and still (case-studies CSS).
 */
async function fill(side: Side): Promise<void> {
  const element = peek(side);
  const href = element?.dataset.href;
  if (!element || !href || filled(element)) return;
  try {
    const response = await fetch(href);
    if (!response.ok) return;
    const page = new DOMParser().parseFromString(await response.text(), 'text/html');
    const content = page.querySelector('main');
    if (!content || filled(element) || !element.isConnected) return;
    for (const node of content.querySelectorAll('script, noscript')) node.remove();
    for (const node of content.querySelectorAll('[id]')) node.removeAttribute('id');
    for (const name of ['data-case-slug', 'data-ring', 'data-astro-transition-scope']) {
      for (const node of content.querySelectorAll(`[${name}]`)) node.removeAttribute(name);
    }
    for (const video of content.querySelectorAll('video')) {
      video.removeAttribute('autoplay');
      video.preload = 'none';
    }
    // In a closed shadow root, out of reach of the page's scripts and of assistive technologies, with the page's styles.
    const view = document.createElement('div');
    view.className = 'peek-page';
    const root = view.attachShadow({ mode: 'closed' });
    const sheets = Array.from(
      document.head.querySelectorAll<HTMLLinkElement | HTMLStyleElement>('link[rel=stylesheet], style'),
      (sheet) => sheet.cloneNode(true) as HTMLLinkElement | HTMLStyleElement,
    );
    const still = document.createElement('style');
    still.textContent = STILL;
    root.append(...sheets, still, ...Array.from(content.childNodes, (node) => document.importNode(node, true)));
    // The styles load once in the document (from the cache): the name stays until they have.
    const loads = sheets
      .filter((sheet): sheet is HTMLLinkElement => sheet instanceof HTMLLinkElement)
      .map(
        (link) =>
          new Promise<void>((resolve) => {
            link.addEventListener(
              'load',
              () => {
                resolve();
              },
              { once: true },
            );
            link.addEventListener(
              'error',
              () => {
                resolve();
              },
              { once: true },
            );
          }),
      );
    view.hidden = true;
    element.append(view);
    await Promise.race([Promise.all(loads), wait(1500)]);
    view.hidden = false;
    element.replaceChildren(view);
    element.inert = true;
    element.setAttribute('data-filled', '');
  } catch {
    // Not loaded: the neighbour's name stands in.
  }
}

/** Once the page is idle, both neighbours are laid in their peeks, so that a swipe shows them at once. */
function fillBoth(): void {
  if (!onCaseStudy() || !touchScreen() || prefersReducedMotion()) return;
  const run = (): void => {
    void fill('next');
    void fill('previous');
  };
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 1500 });
  else setTimeout(run, 300);
}

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** Leaves for the neighbour on `side`, the page going on from where the finger left it. */
async function leave(side: Side): Promise<void> {
  const href = peek(side)?.dataset.href;
  if (!href || isLeaving) {
    springBack();
    return;
  }
  isLeaving = true;
  remember(STORE.swiped, '1');
  try {
    await Promise.race([warm(side), wait(COVER_WAIT_MS)]);
    handOver(prefersReducedMotion() ? 0 : offset, draggedDots());
    await navigate(href);
    // Still here (the navigation was dropped): the page comes back into place.
    if (moving().some((element) => element.style.transform)) springBack();
    else holdScroll(false);
  } finally {
    isLeaving = false;
  }
}

/** The finger's speed over its last moves, in pixels per millisecond. */
function speed(samples: Gesture['samples']): number {
  const last = samples.at(-1);
  const first = samples.find(({ t }) => last && last.t - t <= 100);
  if (!last || !first || last.t === first.t) return 0;
  return (last.x - first.x) / (last.t - first.t);
}

function release(touch: Touch): void {
  const current = gesture;
  gesture = null;
  if (!current?.dragging) return;
  const dx = touch.clientX - current.x;
  const velocity = speed(current.samples);
  const isFarEnough = Math.abs(dx) >= width() * COMMIT;
  const isFlung = Math.abs(dx) >= FLICK_MIN && Math.abs(velocity) >= FLICK && Math.sign(velocity) === Math.sign(dx);
  if (isFarEnough || isFlung) void leave(dx < 0 ? 'next' : 'previous');
  else springBack();
}

/** The gesture's finger among `touches`, if it is there. */
function fingerIn(touches: TouchList): Touch | null {
  if (!gesture) return null;
  for (const touch of Array.from(touches)) if (touch.identifier === gesture.id) return touch;
  return null;
}

/** A second finger (a pinch), or the gesture taken away: the page goes back into place. */
function drop(): void {
  if (gesture?.dragging) springBack();
  gesture = null;
}

/** The hint: once the page has settled, it leans toward the next case study and comes back. */
function nudge(): void {
  window.clearTimeout(nudgeTimer);
  if (!onCaseStudy() || !touchScreen() || prefersReducedMotion() || recall(STORE.swiped)) return;
  const shown = Number(recall(STORE.nudges) ?? '0');
  if (shown >= NUDGES) return;
  nudgeTimer = window.setTimeout(() => {
    if (gesture || isLeaving || offset !== 0 || !onCaseStudy()) return;
    remember(STORE.nudges, String(shown + 1));
    const lean = `translateX(${String(-NUDGE_PX)}px)`;
    const options = { duration: NUDGE_MS, easing: 'cubic-bezier(0.45, 0, 0.55, 1)' };
    const frames = [
      { transform: 'none' },
      { transform: lean, offset: 0.4 },
      { transform: lean, offset: 0.55 },
      { transform: 'none' },
    ];
    for (const element of moving()) element.animate(frames, options);
    const next = peek('next');
    const hidden = next && filled(next) ? 1 : 0;
    next?.animate(
      [
        { transform: 'none', opacity: hidden },
        { transform: lean, opacity: 1, offset: 0.4 },
        { transform: lean, opacity: 1, offset: 0.55 },
        { transform: 'none', opacity: hidden },
      ],
      options,
    );
  }, NUDGE_DELAY_MS);
}

/** Stops the hint, should a finger come first. */
function stopNudge(): void {
  window.clearTimeout(nudgeTimer);
  for (const element of [...moving(), peek('next')]) {
    for (const animation of element?.getAnimations() ?? []) animation.cancel();
  }
}

export function initSwipe(): void {
  if (isReady) return;
  isReady = true;

  // Touch events, not pointer events: on a real finger, Firefox for Android cancels the pointer at its first move on a
  // page that can scroll, and Chrome once it starts scrolling; their touch events go on. The page keeps the browser's
  // own touch-action (CaseStudy.astro): what the browser starts scrolling of a slanted swipe, `holdScroll` stops.
  document.addEventListener(
    'touchstart',
    (event) => {
      if (event.touches.length > 1) {
        drop();
        return;
      }
      const touch = event.changedTouches[0];
      if (!touch || isSliding() || isLeaving || !onCaseStudy()) return;
      stopNudge();
      gesture = { id: touch.identifier, x: touch.clientX, y: touch.clientY, dragging: false, samples: [] };
    },
    { passive: true },
  );

  document.addEventListener(
    'touchmove',
    (event) => {
      const touch = fingerIn(event.changedTouches);
      if (!gesture || !touch) return;
      const dx = touch.clientX - gesture.x;
      const dy = touch.clientY - gesture.y;
      if (!gesture.dragging) {
        if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return;
        // Up or down: the browser scrolls, the gesture is not a swipe.
        if (Math.abs(dx) <= ACROSS * Math.abs(dy)) {
          gesture = null;
          return;
        }
        gesture.dragging = true;
        holdScroll(true);
        // Both ways: the finger may still turn back.
        void warm('next');
        void warm('previous');
      }
      gesture.samples.push({ x: touch.clientX, t: event.timeStamp });
      if (gesture.samples.length > 12) gesture.samples.shift();
      if (prefersReducedMotion()) return;
      const x = Math.max(-width(), Math.min(width(), dx));
      place(x);
      // The dots' light goes toward the neighbour's as far as the page went toward it (dots.ts).
      dragDots(x < 0 ? 1 : -1, Math.abs(x) / width());
    },
    { passive: true },
  );

  document.addEventListener(
    'touchend',
    (event) => {
      const touch = fingerIn(event.changedTouches);
      if (touch) release(touch);
    },
    { passive: true },
  );
  document.addEventListener(
    'touchcancel',
    (event) => {
      // The system took the finger away (a gesture from the screen's edge, a call): the page goes back into place.
      if (fingerIn(event.changedTouches)) drop();
    },
    { passive: true },
  );

  document.addEventListener('astro:page-load', () => {
    gesture = null;
    // The router gave the root element the new page's attributes: the hold went with them.
    isHolding = false;
    offset = 0;
    dropDots();
    nudge();
    fillBoth();
  });
}
