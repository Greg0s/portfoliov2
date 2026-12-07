/**
 * The dive into a case study (journey spec §6, main spec §7.4): a click on the sharp card flies its picture in 0.9 s
 * straight onto the place of the case study's opening media, full width
 * and flush with the top (under the header on a phone), keeping its format, while the rest fades out in 0.3 s; then the client router shows the case
 * study around it, a named view transition handing the picture over to the opening media. In the journey, the card
 * itself flies, out of its 3D turn (see `journey.ts`). "Back to projects" and the browser's Back button play it the
 * other way: the home comes back with only the picture, on the opening media's place, the journey lands on the same
 * project, and the card flies back into its place while the rest fades in. With "reduce motion", the router's fade
 * replaces it (main spec §5.6). The home's URL carries the project's fragment before leaving, so that coming back, by
 * either way, finds the journey on the same project. During the flight, the case study's header and opening rise
 * over the picture, taken from its prefetched page, so that the page opens with them in place; left scrolled past its
 * opening media, the case study fades away while the picture slides down into the screen, fading in as it already
 * shrinks.
 */
import { prefetch } from 'astro:prefetch';
import { navigate } from 'astro:transitions/client';
import { prefersReducedMotion } from './reducedMotion';
import { coverTop } from '../lib/cover';
import { inRing } from './slide';
import { holdStill } from '../scene/rest';
import { currentJourney } from '../scene/journey/registry';

const DIVE_MS = 900;
const FADE_MS = 300;
const EASE = 'cubic-bezier(0.65, 0, 0.35, 1)';
const EASE_OUT = 'cubic-bezier(0.33, 1, 0.68, 1)';
/** How the picture comes in on that way back: it slides down into the screen as it fades in, while it shrinks. */
const SLIDE_IN: Keyframe[] = [
  { opacity: 0, translate: '0 -10vh' },
  { opacity: 1, translate: '0 0' },
];
const SLIDE_IN_MS = 500;
/** How long the way back waits for the journey to rest on the project before giving up on the shrink. */
const WAIT_MS = 4000;

let isReady = false;
let isDiving = false;
/** The project whose case study the visitor is leaving for the home. */
let returning: string | null = null;
/** The dive showed the case study's opening rising already: the page shows it in place. */
let isLanding = false;
/**
 * The way back's picture, made on the case study before the page changes, decoded and drawn, on the root element, which
 * the router keeps: made after the change, a new picture paints nothing for a few frames, a blink.
 */
let prepared: Overlay | null = null;
/** The case study was left scrolled past its opening media: the page fades into the picture rather than slide it. */
let isFading = false;

function isPlainClick(event: MouseEvent): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

const frame = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
  radius: string;
}

/**
 * Where a case study's opening media sits when it opens: full width, in 16:9 like the cards, flush with the top behind
 * the header on a computer, under it on a phone (tokens.css).
 */
const openingMedia = (): Box => {
  const html = document.documentElement;
  const width = html.clientWidth;
  return { left: 0, top: coverTop(), width, height: (width * 9) / 16, radius: '0px' };
};
const boxOf = (element: Element): Box => {
  const rect = element.getBoundingClientRect();
  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
    radius: getComputedStyle(element).borderRadius || '0px',
  };
};
const keyframe = (box: Box): Keyframe => ({
  left: `${String(box.left)}px`,
  top: `${String(box.top)}px`,
  width: `${String(box.width)}px`,
  height: `${String(box.height)}px`,
  borderRadius: box.radius,
});

interface Overlay {
  root: HTMLElement;
  backdrop: HTMLElement;
  picture: HTMLElement;
}

/** The picture, alone over a dark backdrop, fixed at `box`. */
function overlay(image: HTMLImageElement, box: Box, decoded?: HTMLImageElement, parent?: HTMLElement): Overlay {
  const root = document.createElement('div');
  root.className = 'dive';
  root.setAttribute('aria-hidden', 'true');
  const backdrop = document.createElement('div');
  backdrop.className = 'dive-backdrop';
  const picture = document.createElement('div');
  picture.className = 'dive-picture';
  Object.assign(picture.style, keyframe(box));
  const copy = decoded ?? document.createElement('img');
  copy.alt = '';
  if (!decoded) copy.src = image.currentSrc || image.src;
  copy.style.objectPosition = image.style.objectPosition;
  picture.append(copy);
  root.append(backdrop, picture);
  (parent ?? document.body).append(root);
  return { root, backdrop, picture };
}

/** Keys that scroll the page. */
const SCROLL_KEYS = new Set([' ', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End']);

/**
 * Holds the page still while the picture covers it: scrolled under the picture, the home would move on (the journey
 * toward the contact) while the case study loads. Returns the release.
 */
function holdScroll(): () => void {
  const hold = (event: Event): void => {
    if (event instanceof KeyboardEvent && !SCROLL_KEYS.has(event.key)) return;
    // Neither the browser nor the journey, which glides on the wheel, the finger and the keys, moves the page.
    event.preventDefault();
    event.stopPropagation();
  };
  // The journey reads a swipe from its start and its end too.
  const hide = (event: Event): void => {
    event.stopPropagation();
  };
  const options = { capture: true, passive: false } as const;
  const listeners = [
    ['wheel', hold],
    ['touchmove', hold],
    ['keydown', hold],
    ['touchstart', hide],
    ['touchend', hide],
  ] as const;
  listeners.forEach(([name, listener]) => {
    window.addEventListener(name, listener, options);
  });
  return () => {
    listeners.forEach(([name, listener]) => {
      window.removeEventListener(name, listener, options);
    });
  };
}

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** How long the case study's content takes to ease away around the picture on the way back. */
const EASE_AWAY_MS = 320;

/** When the content starts rising, into the flight. */
const RISE_DELAY_MS = 100;

/**
 * The stylesheets being adopted, until they load: the router, finding one already in the page, does not wait for it, so
 * the dive does, or the case study would show unstyled for a moment on a slow connection.
 */
const adopting = new Map<string, Promise<void>>();
/** Once the router has the page, a stylesheet is its to load: the dive adopts none any more. */
let hasHandedOver = false;

/** A stylesheet of the case study's page, loaded into this one before its opening shows. */
function adoptStylesheet(link: HTMLLinkElement): Promise<void> {
  const href = link.getAttribute('href');
  if (!href) return Promise.resolve();
  if (hasHandedOver) return Promise.resolve();
  const pending = adopting.get(href);
  if (pending) return pending;
  if (document.head.querySelector(`link[rel=stylesheet][href="${href}"]`)) return Promise.resolve();
  // The same element as the case study's: the router keeps it when the page changes.
  const adopted = document.importNode(link, true);
  const loaded = new Promise<void>((resolve, reject) => {
    adopted.addEventListener('load', () => {
      resolve();
    });
    adopted.addEventListener('error', reject);
  });
  document.head.append(adopted);
  const settled = loaded.finally(() => adopting.delete(href));
  adopting.set(href, settled);
  return settled;
}

/**
 * The case study's inline stylesheets (the build inlines every stylesheet; in development, one per module, kept by the
 * router by their id), loaded into this page before its opening shows: without them, its header and title would show
 * unstyled during the flight. A sheet the home already has, by its text, is left out, so that none moves in the cascade.
 * The router drops the copies when it swaps the page, for the case study's own, identical.
 */
function adoptInlineStyles(page: Document): void {
  if (hasHandedOver) return;
  const present = new Set(Array.from(document.querySelectorAll('style'), (style) => style.textContent));
  for (const style of page.head.querySelectorAll<HTMLStyleElement>('style')) {
    const id = style.dataset.viteDevId;
    if (id && document.head.querySelector(`style[data-vite-dev-id="${CSS.escape(id)}"]`)) continue;
    if (present.has(style.textContent)) continue;
    present.add(style.textContent);
    document.head.append(document.importNode(style, true));
  }
}

/**
 * The case study's header and opening, from its page (prefetched): its content rises over the picture during the
 * flight, as it does on the page, rather than once the page has opened. Null when the page has not come.
 */
async function caseOpening(href: string): Promise<HTMLElement | null> {
  const response = await fetch(href);
  if (!response.ok) return null;
  const page = new DOMParser().parseFromString(await response.text(), 'text/html');
  const header = page.querySelector('.case-header');
  const article = page.querySelector('article.case');
  if (!header || !article) return null;
  await Promise.all(Array.from(page.head.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet]'), adoptStylesheet));
  adoptInlineStyles(page);
  // The picture flies under the opening media's place, and the body lies below the screen. The page's own media is
  // decoded meanwhile, so that it shows at once when the page takes over from the picture.
  const cover = article.querySelector<HTMLElement>('.cover');
  const media = cover?.querySelector('img');
  if (media) {
    const decoded = new Image();
    decoded.sizes = media.sizes;
    decoded.srcset = media.getAttribute('srcset') ?? '';
    decoded.src = media.getAttribute('src') ?? '';
    await Promise.race([decoded.decode().catch(() => undefined), wait(DIVE_MS)]);
    media.remove();
  }
  cover?.style.setProperty('background', 'transparent');
  article.querySelector('.case-content')?.remove();
  const layer = document.createElement('div');
  layer.className = 'dive-page';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.setProperty('--case-delay', `${String(RISE_DELAY_MS)}ms`);
  layer.append(document.importNode(header, true), document.importNode(article, true));
  return layer;
}

/** The site's header, which fades with the rest of the home. */
const siteHeader = (): HTMLElement | null => document.querySelector<HTMLElement>('body > .header');

/**
 * Flies `image` onto the opening media's place, then opens `href`; from the home, `slug` is the project whose
 * fragment the home keeps, and whose card the journey flies.
 */
async function dive(href: string, image: HTMLImageElement, slug: string | null, target: string): Promise<void> {
  if (isDiving) return;
  isDiving = true;
  // The case study loads during the flight, rather than after it with the picture waiting on screen.
  prefetch(href, { ignoreSlowConnection: true });
  const release = holdScroll();
  // The scenes' long work (the office's preparation) waits: a step of it would stop the flight for a frame or more.
  const still = holdStill();
  // Set from the page's arrival, during the flight.
  const ahead: { opening: HTMLElement | null; flown: boolean } = { opening: null, flown: false };
  try {
    if (slug) history.replaceState(history.state, '', `#${slug}`);
    // Its opening rises with the flight, if the page comes in time.
    void caseOpening(href)
      .then((layer) => {
        if (!layer || ahead.flown) return;
        ahead.opening = layer;
        document.body.append(layer);
      })
      .catch(() => undefined);
    const flight = slug ? currentJourney()?.dive(slug) : null;
    let cover: HTMLElement;
    if (flight) {
      siteHeader()?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: 'linear', fill: 'both' });
      // Never longer than the flight: a journey that stopped drawing meanwhile would hold the case study back.
      await Promise.race([flight, wait(DIVE_MS + 300)]);
      // The card is on the opening media's place: a flat copy takes over from it, for the router.
      const { root, backdrop, picture } = overlay(image, openingMedia());
      backdrop.style.opacity = '0';
      picture.style.viewTransitionName = `cover-${target}`;
      cover = root;
    } else {
      const from = boxOf(image.parentElement ?? image);
      const { root, backdrop, picture } = overlay(image, from);
      backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'linear', fill: 'both' });
      await picture.animate([keyframe(from), keyframe(openingMedia())], {
        duration: DIVE_MS,
        easing: EASE,
        fill: 'forwards',
      }).finished;
      // The router's view transition hands the picture over to the case study's opening media.
      picture.style.viewTransitionName = `cover-${target}`;
      cover = root;
    }
    ahead.flown = true;
    if (ahead.opening) {
      // The content ends its rise, then the page takes over with it in place.
      const rising = ahead.opening.getAnimations({ subtree: true }).map(({ finished }) => finished);
      await Promise.race([Promise.allSettled(rising), wait(400)]);
      isLanding = true;
      // The picture is in place under the content: the page takes over without a named transition, which would draw
      // the picture over the content while the router changes the page.
      cover.querySelector<HTMLElement>('.dive-picture')?.style.removeProperty('view-transition-name');
    }
    // The case study's stylesheets being loaded into this page, the router would not wait for them.
    hasHandedOver = true;
    await Promise.allSettled(adopting.values());
    await navigate(href);
    // The router swaps the page, the picture with it. Still there a moment later, the page never changed (the
    // navigation was dropped on the way, and no other took its place): the browser opens the case study itself.
    if (cover.isConnected) await wait(1500);
    if (cover.isConnected) location.assign(href);
  } finally {
    ahead.flown = true;
    hasHandedOver = false;
    isLanding = false;
    ahead.opening?.remove();
    release();
    still();
    isDiving = false;
  }
}

/**
 * The way back: the home shows only the picture, on the opening media's place, until the journey rests on the
 * project; then its card takes over and flies back into place. In the list, the picture itself flies into the card.
 */
async function shrink(slug: string, faded: boolean): Promise<void> {
  // The scenes' long work, which the home starts on its way in, waits until the card is home.
  const still = holdStill();
  try {
    await flyBack(slug, faded);
  } finally {
    still();
  }
}

async function flyBack(slug: string, faded: boolean): Promise<void> {
  const item = document.getElementById(slug);
  const image = item?.querySelector<HTMLImageElement>('.card img');
  const ahead = prepared;
  prepared = null;
  if (!item || !image) {
    ahead?.root.remove();
    return;
  }
  const { root, backdrop, picture } = ahead ?? overlay(image, openingMedia());
  if (ahead) {
    backdrop.style.removeProperty('opacity');
    // Made where the case study's media was, a little scrolled maybe: it settles on the opening media's place.
    const from = boxOf(picture);
    const to = openingMedia();
    if (Math.abs(from.width - to.width) < 0.5 && Math.abs(from.height - to.height) < 0.5) {
      // Only moved (the page was scrolled a little): it slides on the compositor, so that the home's first frames,
      // laid out and started under it, do not hold it.
      Object.assign(picture.style, keyframe(to));
      picture.animate(
        [{ translate: `${String(from.left - to.left)}px ${String(from.top - to.top)}px` }, { translate: '0 0' }],
        { duration: 250, easing: EASE_OUT },
      );
    } else picture.animate([keyframe(from), keyframe(to)], { duration: 250, easing: EASE_OUT, fill: 'forwards' });
  }
  // The router's view transition hands the case study's opening media over to it. Left scrolled, the page fades away
  // instead, and the picture only comes in with the flight, sliding down into the screen.
  if (faded) picture.style.opacity = '0';
  else picture.style.viewTransitionName = `cover-${slug}`;
  const header = siteHeader();
  header?.style.setProperty('opacity', '0');
  const html = document.documentElement;
  html.dataset.dive = 'back';
  const fadeHeaderIn = (): void => {
    header?.style.removeProperty('opacity');
    header?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: FADE_MS,
      delay: DIVE_MS - FADE_MS,
      easing: 'linear',
      fill: 'backwards',
    });
  };
  // Faded, the picture does not wait for the page to be gone: it shrinks as the page fades away from over it.
  const start = performance.now();
  // The journey starts once the home has loaded, then lands on the project's fragment; the list only needs a frame.
  let hasLanded = false;
  for (;;) {
    await frame();
    if (!root.isConnected) {
      delete html.dataset.dive;
      return;
    }
    const journey = currentJourney();
    // Anything that moved the page meanwhile, the journey goes back to the project, once.
    if (journey && !hasLanded) {
      hasLanded = true;
      if (!journey.isAt(slug)) journey.jumpTo(slug);
    }
    if (journey?.isAt(slug)) {
      // The card's own picture, on a home just come, decoded before it takes over: else the card shows empty for a few
      // frames, a blink between the picture and the card.
      // The other cards' pictures too, without waiting for them: they come back in the last third of the flight, and
      // decoded then, all at once, they would hold that frame.
      for (const other of document.querySelectorAll<HTMLImageElement>('[data-project] .card img'))
        if (other !== image) void other.decode().catch(() => undefined);
      await Promise.race([image.decode().catch(() => undefined), wait(300)]);
      await frame();
      picture.style.viewTransitionName = '';
      const back = journey.undive(slug);
      if (back) {
        root.remove();
        if (faded) image.parentElement?.animate(SLIDE_IN, { duration: SLIDE_IN_MS, easing: EASE_OUT });
        // The card's cartel and pill, lit while the journey waited under the picture, go at once: transitions come
        // back once a frame has been drawn without them.
        void frame()
          .then(frame)
          .then(() => {
            delete html.dataset.dive;
          });
        fadeHeaderIn();
        await back;
        return;
      }
      break;
    }
    if (document.documentElement.dataset.journey !== 'on' || performance.now() - start > WAIT_MS) break;
  }
  await frame();
  picture.style.viewTransitionName = '';
  delete html.dataset.dive;
  fadeHeaderIn();
  backdrop.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: FADE_MS,
    delay: DIVE_MS - FADE_MS,
    easing: 'linear',
    fill: 'both',
  });
  if (faded) {
    picture.style.removeProperty('opacity');
    picture.animate(SLIDE_IN, { duration: SLIDE_IN_MS, easing: EASE_OUT });
  }
  await picture.animate([keyframe(openingMedia()), keyframe(boxOf(image.parentElement ?? image))], {
    duration: DIVE_MS,
    easing: EASE,
    fill: 'forwards',
  }).finished;
  root.remove();
}

/**
 * Stops the page's momentum. The router keeps the document, and its scroller with it: a finger's fling still running
 * as the visitor leaves a page goes on scrolling the next one (the home's journey, which it then carries away from
 * the project). On touch screens, the root stops scrolling for two frames; the router swapping the root's
 * attributes, it is done again after the swap.
 */
/**
 * The case study's content, header and footer fade away; its opening media stays. Each goes the way it came, backwards:
 * the header and its shade rising off, the fade under the title fading out, the content sinking a little.
 */
function easeAway(): Promise<void> {
  const timing = { duration: EASE_AWAY_MS, easing: 'cubic-bezier(0.33, 0, 0.2, 1)', fill: 'forwards' } as const;
  const gone = { opacity: 0 };
  const moves: Animation[] = [];
  for (const part of document.querySelectorAll<HTMLElement>(
    '[data-case-slug] .sheet, [data-case-slug] .next, .case-footer, .peeks',
  ))
    moves.push(
      part.animate(
        [
          { opacity: 1, translate: '0 0' },
          { ...gone, translate: '0 14px' },
        ],
        timing,
      ),
    );
  const header = document.querySelector<HTMLElement>('.case-header');
  if (header)
    moves.push(
      header.animate(
        [
          { opacity: 1, translate: '0 0' },
          { ...gone, translate: '0 -12px' },
        ],
        timing,
      ),
    );
  const cover = document.querySelector<HTMLElement>('[data-case-slug] .cover');
  if (cover)
    moves.push(cover.animate([{ opacity: 1 }, gone], { ...timing, easing: 'linear', pseudoElement: '::before' }));
  return Promise.all(moves.map(({ finished }) => finished.catch(() => undefined))).then(() => undefined);
}

/** The homes already warmed, by their address. */
const warmed = new Set<string>();

/**
 * On a case study, once the page is idle: the home it leads back to, loaded ahead with its stylesheets and scripts, so
 * that the way back does not wait for them (a visit that came straight to the case study has none of them yet).
 */
function warmHome(): void {
  const link = document.querySelector<HTMLAnchorElement>('.case-header .back');
  if (!link) return;
  const url = new URL(link.href);
  url.hash = '';
  if (warmed.has(url.href)) return;
  warmed.add(url.href);
  const idle = (callback: () => void): void => {
    if ('requestIdleCallback' in window) requestIdleCallback(callback, { timeout: 3000 });
    else setTimeout(callback, 1500);
  };
  idle(() => {
    prefetch(url.href, { ignoreSlowConnection: false });
    void fetch(url.href)
      .then((response) => (response.ok ? response.text() : ''))
      .then((html) => {
        const page = new DOMParser().parseFromString(html, 'text/html');
        const hints: [string, string, string | null][] = [
          ...Array.from(
            page.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet]'),
            (style): [string, string, string | null] => ['preload', style.getAttribute('href') ?? '', 'style'],
          ),
          ...Array.from(
            page.querySelectorAll<HTMLScriptElement>('script[type=module][src]'),
            (script): [string, string, string | null] => ['modulepreload', script.getAttribute('src') ?? '', null],
          ),
        ];
        for (const [rel, href, as] of hints) {
          if (!href || document.head.querySelector(`link[href="${CSS.escape(href)}"]`)) continue;
          const hint = document.createElement('link');
          hint.rel = rel;
          hint.href = href;
          if (as) hint.as = as;
          document.head.append(hint);
        }
      })
      .catch(() => undefined);
  });
}

function stopFling(): void {
  if (!matchMedia('(pointer: coarse)').matches) return;
  const html = document.documentElement;
  html.style.overflow = 'hidden';
  void frame()
    .then(frame)
    .then(() => {
      html.style.removeProperty('overflow');
    });
}

export function initDive(): void {
  if (isReady) return;
  isReady = true;
  // On the root element, which the router keeps: after the journey's own handling (a blurred card comes into focus
  // first), before the router's.
  document.documentElement.addEventListener('click', (event) => {
    if (event.defaultPrevented || !isPlainClick(event) || prefersReducedMotion()) return;
    const target = event.target instanceof Element ? event.target : null;
    const link = target?.closest<HTMLAnchorElement>('a.card');
    const image = link?.querySelector<HTMLImageElement>('img');
    const slug = link?.dataset.slug;
    if (!link || !image || !slug) return;
    event.preventDefault();
    void dive(link.href, image, link.closest('[data-project]')?.id ?? null, slug);
  });

  // A view transition the browser skips (the viewport changed meanwhile, as a phone's address bar does) is no error:
  // the page has changed, without the animation. The router leaves that rejection unhandled.
  window.addEventListener('unhandledrejection', (event) => {
    const reason: unknown = event.reason;
    if (reason instanceof DOMException && reason.message.startsWith('Transition was')) event.preventDefault();
  });

  // A finger or a button on a card: its case study loads already, before the click.
  document.documentElement.addEventListener(
    'pointerdown',
    (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const link = target?.closest<HTMLAnchorElement>('a.card');
      if (link) prefetch(link.href, { ignoreSlowConnection: true });
    },
    { passive: true },
  );

  // Leaving a case study for the home: the picture comes back over it. For another case study, the page slides
  // sideways instead (slide.ts).
  document.addEventListener('astro:before-preparation', (event) => {
    const slug = document.querySelector<HTMLElement>('[data-case-slug]')?.dataset.caseSlug ?? null;
    returning = inRing(event.to.pathname) ? null : slug;
    // Scrolled past its opening media, the picture would slide in from above the screen: the page fades into it.
    const media = document.querySelector<HTMLImageElement>('[data-case-slug] .cover img');
    prepared?.root.remove();
    prepared = null;
    isFading = Boolean(returning && media && media.getBoundingClientRect().bottom < innerHeight / 4);
    if (isFading) media?.style.setProperty('view-transition-name', 'none');
    // From its opening media, everything around the picture eases away, sinking a little, while the home loads: the
    // router's quick fade then only has the picture and the dark to hand over.
    if (returning && !isFading && !prefersReducedMotion()) {
      const load = event.loader;
      const target = returning;
      const decoded = media?.currentSrc ? new Image() : null;
      if (decoded && media) decoded.src = media.currentSrc;
      event.loader = async () => {
        await Promise.all([load(), easeAway(), decoded?.decode().catch(() => undefined)]);
        if (!decoded || !media || event.signal.aborted) return;
        // The way back's picture, over the case study's own, in its place: the view transition hands it over to itself.
        prepared = overlay(media, boxOf(media), decoded, document.documentElement);
        prepared.backdrop.style.opacity = '0';
        prepared.picture.style.viewTransitionName = `cover-${target}`;
        media.style.setProperty('view-transition-name', 'none');
        await frame();
      };
    }
    stopFling();
  });
  // The overlay already shows the page as it opens: it changes at once, without the router's fade.
  document.addEventListener('astro:page-load', warmHome);
  document.addEventListener('astro:before-swap', (event) => {
    if (isLanding) event.viewTransition.skipTransition();
  });
  document.addEventListener('astro:after-swap', () => {
    // Set before the page is drawn: the router has just given the root element the new page's attributes.
    if (isLanding) document.documentElement.dataset.diveLanded = '';
    if (isFading) document.documentElement.dataset.diveFade = '';
    const wasFading = isFading;
    isLanding = false;
    isFading = false;
    stopFling();
    const slug = returning;
    returning = null;
    if (!slug || prefersReducedMotion() || !document.getElementById(slug)?.matches('[data-project]')) {
      prepared?.root.remove();
      prepared = null;
      return;
    }
    void shrink(slug, wasFading);
  });
}
