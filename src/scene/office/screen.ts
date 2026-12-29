/**
 * The screen comes alive (office spec §6): the copy of the screen's template laid onto the monitor, run here. On desktop,
 * hovering a link of the contact opens its page in Firefox, from its icon in the taskbar to the full screen in 0.4 s,
 * with the four pages in four tabs, the hovered one in front; the email opens Thunderbird instead, and Firefox shrinks
 * back (and Thunderbird when a page is hovered after the email: every hover leaves one window open, Grégoire's ask of
 * 5 December 2026). A page left under the mouse scrolls slowly down after 1.1 s, to its end in 5 to 12 s (at most 140 px/s); the
 * windows shrink back 0.6 s after the mouse leaves the links. On desktop, the visitor can also click: every icon of the
 * taskbar opens its app (office spec §6, « Les logiciels », Grégoire's ask of 2 December 2026), each in its own window, several at once;
 * a click on the icon of the window in front minimizes it, on another one brings it to the front. Firefox's tabs bring
 * their page to the front; a page opened by a click never scrolls by itself, the visitor's wheel scrolls it (Grégoire's
 * ask of 29 December 2026). The minimize button sends a window back to the taskbar, the close button closes its app,
 * Firefox and Thunderbird included (Grégoire's choice of 2 December 2026, replacing that of 26 November). A hover still takes over, and once
 * the mouse leaves the links the screen goes back to the bare desktop, whatever was clicked before (his choice of the
 * same day): the open apps wait in the taskbar. The apps load on demand (`apps/`), each on its icon's first hover. With
 * every app open at once, Windows gives up: the windows stop answering, then the blue screen, and the PC restarts on
 * another wallpaper (as after `rm -rf /*` in the terminal). The Recycle Bin asks whether to empty itself, hands
 * « Oui » over to the office (which goes dark and draws new pictures, and a new wallpaper), then owns up that nothing
 * happened. The wallpaper is one of Grégoire's photos, drawn at random. On phones, with no mouse to hover the links,
 * a tap on the screen opens the pages in turn (Grégoire's choice, 5 November 2026): the first tap opens LinkedIn as a
 * hover would, the next one shrinks Firefox back, the third opens GitHub, and so on through the CV and Instagram, then
 * LinkedIn again; the email is left out. The taskbar's clock shows the visitor's time, or a time of the moment they
 * chose; on a computer it opens a panel with the scene's three moments (office spec §6).
 */
import { askMoment, carryingOver, chosenMoment, CLOCK, clockText, forgetMoment } from './moment-choice';
import { currentMoment } from '../time';
import { track } from '../../motion/analytics';
import { reachedBySwitch } from '../../motion/language';
import { takeFirstWallpaper } from './first-draw';
import type { AppContext, AppModule, AppName, AppWindow, Photo } from './apps/types';

/** The links' pages; the email opens the mail app. */
export type ScreenPage = 'LinkedIn' | 'GitHub' | 'CV' | 'Instagram' | 'Email';
const PAGES: readonly ScreenPage[] = ['LinkedIn', 'GitHub', 'CV', 'Instagram', 'Email'];

/** Firefox's view, under its tabs and its toolbar. */
const VIEW_H = 670;
const SCROLL_AFTER = 1100;
const CLOSE_AFTER = 600;
const DONE_AFTER = 450;
/** All the apps open: how long their windows stay frozen before the blue screen. */
const FREEZE = 1400;
/** The pages a tap on the phones' screen opens in turn (the email left out). */
const TAP_PAGES: readonly ScreenPage[] = ['LinkedIn', 'GitHub', 'CV', 'Instagram'];

/** The apps' modules, each its own chunk. */
const LOADERS: Record<AppName, () => Promise<AppModule>> = {
  start: () => import('./apps/start'),
  explorer: () => import('./apps/explorer'),
  code: () => import('./apps/code'),
  figma: () => import('./apps/figma'),
  blender: () => import('./apps/blender'),
  spotify: () => import('./apps/spotify'),
  lightroom: () => import('./apps/lightroom'),
  notion: () => import('./apps/notion'),
  terminal: () => import('./apps/terminal'),
  discord: () => import('./apps/discord'),
  photos: () => import('./apps/photos'),
};
/** The taskbar's apps that must all be open for Windows to give up (the Start menu is not an app). */
const ALL_APPS = [
  'explorer',
  'code',
  'mail',
  'figma',
  'blender',
  'spotify',
  'lightroom',
  'firefox',
  'notion',
  'terminal',
  'discord',
] as const;
/** The taskbar: the first icon's left edge and the step from one icon to the next; its middle on the screen. */
const TASKBAR = { first: 407, step: 40, size: 26, middle: 776 };

export interface ScreenOptions {
  /** Phones: the desktop alone, the Recycle Bin inactive. */
  mobile: boolean;
  still: boolean;
  reduce: boolean;
  locale: string;
  /** « Oui » in the Recycle Bin's dialog: the office goes dark and draws new pictures, then calls `redrawn`. */
  onEmpty: () => void;
}

export interface Screen {
  element: HTMLElement;
  /** Shows a link's page, or none; for the tests and the captures too. */
  show(page: ScreenPage | ''): void;
  /** Opens an app, as a click on its icon would (for the tests and the captures). */
  launch(name: AppName, argument?: unknown): Promise<void>;
  /** Whether the camera is at rest: the Recycle Bin answers only then. */
  setLive(live: boolean): void;
  /** The new draw is done, in the dark: the desktop comes back, and once the scene is back, the message. */
  redrawn(): void;
  /** Draws another wallpaper, in the dark; resolves once it is ready to show (or after a second at most). */
  drawWallpaper(): Promise<void>;
  dispose(): void;
}

/** The wallpaper shown last, within the page's document. */
let lastWallpaper = '';

export function createScreen(template: HTMLTemplateElement, links: ParentNode, options: ScreenOptions): Screen {
  const fragment = template.content.cloneNode(true) as DocumentFragment;
  const element = fragment.firstElementChild as HTMLElement;
  const query = <T extends Element = HTMLElement>(selector: string): T[] => [...element.querySelectorAll<T>(selector)];

  const tabs = new Map(query('[data-tab]').map((node) => [node.dataset.tab ?? '', node]));
  const pages = new Map(query('[data-page]').map((node) => [node.dataset.page ?? '', node]));
  const icons = new Map(query('[data-app]').map((node) => [node.dataset.app ?? '', node]));
  const address = element.querySelector<HTMLElement>('[data-address]');

  // ---- The wallpaper, set before the copy reaches the page so that only the drawn one loads.
  const wallpaper = element.querySelector<HTMLImageElement>('.wallpaper');
  const wallpapers = JSON.parse(wallpaper?.dataset.wallpapers ?? '[]') as string[];
  // A phone keeps the one the loading-ahead queue drew and fetched.
  const firstWallpaper = options.mobile ? takeFirstWallpaper() : null;
  const drawnAhead = firstWallpaper === null ? undefined : wallpapers[firstWallpaper];
  let current = '';
  const drawWallpaper = (keep = false): HTMLImageElement | null => {
    const candidates = wallpapers.length > 1 ? wallpapers.filter((src) => src !== current) : wallpapers;
    const kept = keep && wallpapers.includes(lastWallpaper) ? lastWallpaper : undefined;
    const first = current === '' ? drawnAhead : undefined;
    const next = kept ?? first ?? candidates[Math.floor(Math.random() * candidates.length)];
    if (!wallpaper || next === undefined) return null;
    current = next;
    lastWallpaper = next;
    wallpaper.src = next;
    return wallpaper;
  };
  // In the other language, or at another moment of the day, the screen keeps the wallpaper it showed.
  drawWallpaper(reachedBySwitch() || carryingOver());

  // ---- Windows: Firefox and Thunderbird are in the template, the apps come from their modules.
  const windows = new Map<string, HTMLElement>();
  const firefox = element.querySelector<HTMLElement>('[data-firefox]');
  const mail = element.querySelector<HTMLElement>('[data-mail]');
  if (firefox) windows.set('firefox', firefox);
  if (mail) windows.set('mail', mail);
  const apps = new Map<string, AppWindow>();
  /** The windows open (shown or minimized), Firefox always: it holds the pages. */
  const running = new Set<string>(['firefox']);
  let zIndex = 10;
  let isCrashing = false;
  /** Read again after an `await`: the crash may have started meanwhile. */
  const halted = (): boolean => isCrashing;
  let freezeTimer = 0;

  /** The window in front, if any. */
  const top = (): string => {
    let best = '';
    let bestZ = -1;
    for (const [name, node] of windows) {
      if (!node.hasAttribute('data-shown')) continue;
      const z = Number(node.style.zIndex || 0);
      if (z > bestZ) {
        bestZ = z;
        best = name;
      }
    }
    return best;
  };
  const refresh = (): void => {
    const front = top();
    element.dataset.open = front;
    for (const [name, icon] of icons) {
      // The Start button shows no line, open or not.
      icon.toggleAttribute('data-running', running.has(name) && name !== 'start');
      icon.toggleAttribute('data-front', name === front && name !== 'start');
    }
    // The Recycle Bin waits while a window is open: its dialog would open behind it.
    refreshBin();
  };
  const present = (name: string, on: boolean): void => {
    const node = windows.get(name);
    if (!node) return;
    // The Start menu closes as soon as another window comes forward.
    if (on && name !== 'start' && windows.get('start')?.hasAttribute('data-shown')) present('start', false);
    if (on) {
      zIndex += 1;
      node.style.zIndex = String(zIndex);
      running.add(name);
    }
    node.toggleAttribute('data-shown', on);
    if (!on) apps.get(name)?.hide?.();
    refresh();
  };
  const hideAll = (): void => {
    for (const name of windows.keys()) present(name, false);
  };

  // Firefox's tab in front (kept while Firefox shrinks back), and the link's page last shown.
  let open: ScreenPage | '' = '';
  /** What the visitor chose by clicking (desktop), until a hover of the links clears it. */
  let chosen: ScreenPage | '' = '';
  let isLive = false;
  let shown = 'LinkedIn';
  let scrollTimer = 0;
  let closeTimer = 0;
  let doneTimer = 0;

  const front = (name: string): void => {
    for (const [key, tab] of tabs) tab.toggleAttribute('data-active', key === name);
    for (const [key, page] of pages) page.toggleAttribute('data-active', key === name);
    if (address) address.textContent = tabs.get(name)?.dataset.url ?? '';
  };
  front(shown);

  /** A page's capture loads on its link's first hover. */
  const load = (page: HTMLElement): void => {
    for (const image of page.querySelectorAll<HTMLImageElement>('img[data-src]')) {
      image.decoding = 'async';
      image.src = image.dataset.src ?? '';
      image.removeAttribute('data-src');
    }
  };

  const scrollOf = (page: HTMLElement): HTMLElement | null => page.querySelector<HTMLElement>('.scroll');
  const rewind = (page: HTMLElement): void => {
    const scroll = scrollOf(page);
    if (!scroll) return;
    scroll.style.transition = 'none';
    scroll.style.transform = '';
    // Only a page scrolled by hand has a scroll of its own: setting it on the others would lay the page out for nothing.
    if (page.hasAttribute('data-by-hand')) scroll.parentElement?.scrollTo(0, 0);
    page.removeAttribute('data-by-hand');
  };
  /** Hands a page to the visitor's wheel, from where it is: its own scroll replaces the move that took it down. */
  const handOver = (page: HTMLElement): void => {
    const scroll = scrollOf(page);
    if (!scroll || page.hasAttribute('data-by-hand')) return;
    const { transform } = getComputedStyle(scroll);
    const top = transform === 'none' ? 0 : -new DOMMatrix(transform).m42;
    scroll.style.transition = 'none';
    scroll.style.transform = '';
    page.toggleAttribute('data-by-hand', true);
    scroll.parentElement?.scrollTo(0, top);
  };
  const scrollDown = (page: HTMLElement): void => {
    const scroll = scrollOf(page);
    if (!scroll) return;
    const by = Math.max(0, Number(page.dataset.height) - VIEW_H);
    // To its end in 5 to 12 s, slow at both ends; the long LinkedIn page goes no faster than 140 px/s.
    const duration = Math.round(Math.max(Math.min(12000, Math.max(5000, (by / 70) * 1000)), (by / 140) * 1000));
    scroll.style.transition = `transform ${String(duration)}ms cubic-bezier(0.45, 0.05, 0.55, 0.95)`;
    scroll.style.transform = `translateY(${String(-by)}px)`;
  };

  /** Shows a link's page, or none. `isByHand`: opened by a click, the page waits for the visitor's wheel. */
  function show(page: ScreenPage | '', isByHand = false): void {
    window.clearTimeout(closeTimer);
    if (!page) {
      open = '';
      window.clearTimeout(scrollTimer);
      hideAll();
      return;
    }
    const win = page === 'Email' ? 'mail' : 'firefox';
    const isAlreadyOpen = page === open && top() === win;
    open = page;
    const node = pages.get(page);
    // A page a click opened goes back to scrolling by itself once its link is hovered.
    if (isAlreadyOpen && (isByHand || !node?.hasAttribute('data-by-hand'))) {
      if (isByHand && node) {
        window.clearTimeout(scrollTimer);
        handOver(node);
      }
      return;
    }
    present(win, true);
    if (page === 'Email') {
      element.toggleAttribute('data-mail-seen', true);
      checkAllOpen();
      return;
    }
    window.clearTimeout(scrollTimer);
    if (!node) return;
    // A hovered page starts again from the top; between clicks, each tab stays where the visitor left it.
    for (const other of pages.values()) if (!isByHand || !other.hasAttribute('data-by-hand')) rewind(other);
    if (isByHand) handOver(node);
    load(node);
    shown = page;
    front(shown);
    if (!isByHand && !options.still && !options.reduce) {
      scrollTimer = window.setTimeout(() => {
        scrollDown(node);
      }, SCROLL_AFTER);
    }
  }

  // ---- The apps, each from its module on demand.
  const data = JSON.parse(element.dataset.photos ?? '{}') as { wallpapers?: Photo[]; frame?: Photo[] };
  const strip = element.dataset.strip ?? '';
  const base = element.dataset.base ?? '/';
  const loading = new Map<AppName, Promise<AppModule>>();
  const moduleOf = (name: AppName): Promise<AppModule> => {
    let promise = loading.get(name);
    if (!promise) {
      promise = LOADERS[name]();
      // A failed load (offline) is tried again on the next click.
      promise.catch(() => loading.delete(name));
      loading.set(name, promise);
    }
    return promise;
  };
  const contextFor = (name: AppName): AppContext => ({
    locale: options.locale === 'en' ? 'en' : 'fr',
    asset: (path) => `${base}${path.replace(/^\/+/, '')}`,
    icon: (index, size) =>
      `background-image: url(${strip}); background-size: ${String(size * 16)}px ${String(size)}px; background-position: ${String(-index * size)}px 0`,
    wallpapers: data.wallpapers ?? [],
    frame: data.frame ?? [],
    setWallpaper: (src) => {
      if (!wallpaper) return;
      current = src;
      lastWallpaper = src;
      wallpaper.src = src;
    },
    open: (other, argument) => {
      if (other === 'firefox' || other === 'mail') {
        chosen = other === 'mail' ? 'Email' : (shown as ScreenPage);
        show(chosen, true);
      } else void launch(other, argument);
    },
    close: () => {
      closeApp(name);
    },
    crash: (reason) => void crash(reason),
    restart: () => void crash('restart'),
  });

  /** Where a window grows from: its icon in the taskbar (Photos', last, shows as it opens). */
  const iconIndex = (name: string): number => {
    const node = icons.get(name);
    return node ? [...icons.values()].indexOf(node) : 6;
  };
  const placeOrigin = (name: string, node: HTMLElement): void => {
    const x = TASKBAR.first + iconIndex(name) * TASKBAR.step + TASKBAR.size / 2 - node.offsetLeft;
    const y = TASKBAR.middle - node.offsetTop;
    node.style.setProperty('--origin-x', `${String(x)}px`);
    node.style.setProperty('--origin-y', `${String(y)}px`);
  };

  async function launch(name: AppName, argument?: unknown): Promise<void> {
    if (isCrashing) return;
    const existing = apps.get(name);
    if (existing) {
      existing.focus?.(argument);
      present(name, true);
      return;
    }
    let module: AppModule;
    try {
      module = await moduleOf(name);
    } catch {
      return;
    }
    if (halted() || apps.has(name) || !isLive) return;
    const app = module.mount(contextFor(name), argument);
    apps.set(name, app);
    windows.set(name, app.element);
    // Under the taskbar's own layer, above the desktop's dialogs.
    const taskbar = element.querySelector('.taskbar');
    element.insertBefore(app.element, taskbar);
    placeOrigin(name, app.element);
    // Drawn closed first, so that it grows from its icon.
    app.element.getBoundingClientRect();
    present(name, true);
    app.focus?.(argument);
    track('screen-app', { app: name });
    checkAllOpen();
  }

  function closeApp(name: string): void {
    const app = apps.get(name);
    if (!app) return;
    present(name, false);
    running.delete(name);
    apps.delete(name);
    window.setTimeout(() => {
      // Gone once it has shrunk back, unless it was opened again meanwhile.
      if (apps.get(name) === app) return;
      if (windows.get(name) === app.element) windows.delete(name);
      app.dispose?.();
      app.element.remove();
    }, 300);
    refresh();
  }

  function closeAll(): void {
    for (const name of [...apps.keys()]) closeApp(name);
    hideAll();
    running.clear();
    running.add('firefox');
    element.removeAttribute('data-mail-seen');
    refresh();
  }

  /** Every app open at once: their windows stop answering, then the blue screen. */
  function checkAllOpen(): void {
    if (isCrashing || !ALL_APPS.every((name) => running.has(name))) return;
    isCrashing = true;
    for (const node of windows.values()) if (node.hasAttribute('data-shown')) node.toggleAttribute('data-frozen', true);
    element.toggleAttribute('data-frozen', true);
    // The crash's module, while the windows freeze.
    const ready = import('./apps/crash');
    freezeTimer = window.setTimeout(() => {
      void ready.then(() => crash('overload', true));
    }, FREEZE);
  }

  /** The blue screen (or a plain restart), then the PC restarts on another wallpaper, every app closed. */
  async function crash(reason: 'rm' | 'overload' | 'restart', frozen = false): Promise<void> {
    if (isCrashing && !frozen) return;
    isCrashing = true;
    track('screen-crash', { reason });
    window.clearTimeout(closeTimer);
    try {
      const { runCrash } = await import('./apps/crash');
      await runCrash(element, {
        locale: options.locale === 'en' ? 'en' : 'fr',
        reason,
        reduce: options.reduce,
        logo: contextFor('start').icon(0, 64),
        dark: async () => {
          for (const node of windows.values()) node.removeAttribute('data-frozen');
          element.removeAttribute('data-frozen');
          closeAll();
          open = '';
          chosen = '';
          const image = drawWallpaper();
          await Promise.race([
            image?.decode().catch(() => undefined),
            new Promise<void>((resolve) => setTimeout(resolve, 1000)),
          ]);
        },
      });
    } finally {
      isCrashing = false;
      for (const node of windows.values()) node.removeAttribute('data-frozen');
      element.removeAttribute('data-frozen');
    }
  }

  // ---- The links of the contact: their pages on hover and on focus (desktop only).
  const pageOf = (target: EventTarget | null): ScreenPage | '' => {
    const node = target instanceof Element ? target.closest<HTMLElement>('[data-screen-page]') : null;
    const page = node?.dataset.screenPage as ScreenPage | undefined;
    return page && PAGES.includes(page) ? page : '';
  };
  const enter = (event: Event): void => {
    const page = pageOf(event.target);
    if (!page || !isLive || isCrashing) return;
    // Every other window shrinks back to the taskbar: the page hovered last is the only one open (Firefox goes when
    // the email takes over, Thunderbird when a page does, and any app opened by a click before).
    const win = page === 'Email' ? 'mail' : 'firefox';
    for (const [name, node] of windows) {
      if (name !== win && node.hasAttribute('data-shown')) present(name, false);
    }
    show(page);
  };
  const leave = (event: Event): void => {
    if (!pageOf(event.target) || isCrashing) return;
    window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => {
      chosen = '';
      show('');
    }, CLOSE_AFTER);
  };
  if (!options.mobile) {
    links.addEventListener('pointerover', enter);
    links.addEventListener('pointerout', leave);
    links.addEventListener('focusin', enter);
    links.addEventListener('focusout', leave);
  }

  // ---- Clicks on the desktop: the taskbar's icons open their app, Firefox's tabs pick their page.
  const isApp = (name: string): name is AppName => name in LOADERS;
  const clickIcon = (name: string): void => {
    const node = windows.get(name);
    const isShown = node?.hasAttribute('data-shown') ?? false;
    if (isShown && top() === name) {
      // The window in front goes back to the taskbar.
      if (name === 'firefox' || name === 'mail') {
        chosen = '';
        open = '';
      }
      present(name, false);
      return;
    }
    if (name === 'firefox') {
      chosen = shown as ScreenPage;
      if (isShown) present('firefox', true);
      else show(chosen, true);
      return;
    }
    if (name === 'mail') {
      chosen = 'Email';
      if (isShown) present('mail', true);
      else show('Email', true);
      return;
    }
    if (isApp(name)) void launch(name);
  };
  const choose = (event: Event): void => {
    if (!isLive || options.mobile || isCrashing) return;
    const target = event.target instanceof Element ? event.target : null;
    const app = target?.closest<HTMLElement>('[data-app]')?.dataset.app;
    const tab = target?.closest<HTMLElement>('[data-tab]')?.dataset.tab as ScreenPage | undefined;
    const button = target?.closest<HTMLElement>('[data-window]')?.dataset.window;
    const win = target?.closest<HTMLElement>('[data-win], [data-firefox], [data-mail]');
    const winName = win ? (win.dataset.win ?? (win.hasAttribute('data-firefox') ? 'firefox' : 'mail')) : '';
    if (app) {
      clickIcon(app);
    } else if (tab && PAGES.includes(tab)) {
      chosen = tab;
      show(tab, true);
    } else if (button === 'minimize' || button === 'close') {
      if (winName === 'firefox' || winName === 'mail') {
        chosen = '';
        open = '';
      }
      present(winName, false);
      // The close button closes every app, Firefox and Thunderbird too (Grégoire's choice, 2 December 2026).
      if (button === 'close' && (winName === 'firefox' || winName === 'mail')) {
        running.delete(winName);
        refresh();
      } else if (button === 'close') closeApp(winName);
    }
  };
  // A click in a window behind the others brings it to the front.
  const raise = (event: PointerEvent): void => {
    if (!isLive || options.mobile || isCrashing) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('[data-window]')) return;
    const win = target?.closest<HTMLElement>('[data-win], [data-firefox], [data-mail]');
    // A click anywhere but in the Start menu or on its button closes it, as in Windows.
    if (win?.dataset.win !== 'start' && !target?.closest('[data-app="start"]')) present('start', false);
    if (!win?.hasAttribute('data-shown')) return;
    const name = win.dataset.win ?? (win.hasAttribute('data-firefox') ? 'firefox' : 'mail');
    if (top() !== name) present(name, true);
  };
  // An icon hovered: its app loads ahead of the click.
  const ahead = (event: PointerEvent): void => {
    const name = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-app]')?.dataset.app : '';
    if (name && isApp(name)) void moduleOf(name).catch(() => undefined);
  };
  // The wheel over a list that scrolls (a page of Firefox opened by a click, the Explorer's photos, Spotify's tracks...) scrolls it, as long as it can: the
  // journey takes every other turn of the wheel for itself.
  const wheel = (event: WheelEvent): void => {
    if (!isLive || isCrashing || event.ctrlKey) return;
    let node = event.target instanceof Element ? event.target : null;
    while (node && node !== element) {
      if (node instanceof HTMLElement && node.scrollHeight > node.clientHeight + 1) {
        const overflow = getComputedStyle(node).overflowY;
        const room = event.deltaY > 0 ? node.scrollHeight - node.clientHeight - node.scrollTop : node.scrollTop;
        if ((overflow === 'auto' || overflow === 'scroll') && room > 0.5) {
          event.preventDefault();
          event.stopPropagation();
          node.scrollTop += event.deltaMode === 1 ? event.deltaY * 18 : event.deltaY;
          return;
        }
      }
      node = node.parentElement;
    }
  };
  if (!options.mobile) {
    element.addEventListener('wheel', wheel, { passive: false });
    element.addEventListener('click', choose);
    element.addEventListener('pointerdown', raise);
    element.addEventListener('pointerover', ahead);
  }

  // ---- The phones' taps on the screen: a page, then the desktop, then the next page.
  let nextTap = 0;
  const tap = (): void => {
    if (!isLive) return;
    if (open) {
      show('');
      // The next page's capture loads while the desktop shows.
      const next = pages.get(TAP_PAGES[nextTap] ?? '');
      if (next) load(next);
      return;
    }
    const page = TAP_PAGES[nextTap] ?? 'LinkedIn';
    nextTap = (nextTap + 1) % TAP_PAGES.length;
    show(page);
  };
  if (options.mobile) {
    element.addEventListener('click', tap);
    element.style.cursor = 'pointer';
  }

  // ---- The Recycle Bin.
  let dialog: '' | 'ask' | 'done' = '';
  const setDialog = (next: typeof dialog): void => {
    dialog = next;
    element.dataset.dialogOpen = next;
    refreshBin();
  };
  function refreshBin(): void {
    element.toggleAttribute('data-bin-live', isLive && !options.mobile && !top() && dialog === '' && !isCrashing);
  }
  // ---- The clock's panel: the scene's three moments (office spec §6). A click on the clock opens it, a click anywhere
  // else on the screen closes it, and choosing a moment asks the journey for it.
  const showMoments = (on: boolean): void => {
    element.toggleAttribute('data-moments-open', on);
  };
  element.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const asked = target.closest<HTMLElement>('[data-moment-choice]')?.dataset.momentChoice;
    if (asked === 'aube' || asked === 'crepuscule' || asked === 'nuit') {
      showMoments(false);
      track('moment', { moment: asked });
      askMoment(asked);
      return;
    }
    if (asked === 'actuelle') {
      // Back to the visitor's own time: the scene takes the moment of their hour, the clocks run to it.
      showMoments(false);
      track('moment', { moment: asked });
      forgetMoment();
      const now = new Date();
      if (!askMoment(currentMoment(now, location.search), false, clockText(now))) tick();
      return;
    }
    if (target.closest('[data-moments]')) return;
    if (target.closest('.time') && element.hasAttribute('data-screen-live') && !isCrashing) {
      showMoments(!element.hasAttribute('data-moments-open'));
      return;
    }
    showMoments(false);
  });
  element.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.closest('[data-bin]') && element.hasAttribute('data-bin-live')) {
      setDialog('ask');
      track('bin-open');
      return;
    }
    const answer = target.closest<HTMLElement>('[data-answer]')?.dataset.answer;
    if (answer === 'yes') {
      setDialog('');
      track('bin-empty');
      options.onEmpty();
    } else if (answer === 'no' || answer === 'ok') {
      setDialog('');
    }
  });

  // ---- The clock: the visitor's time, and the date in the language of the page.
  const clock = element.querySelector('[data-clock]');
  const date = element.querySelector('[data-date]');
  const dateFormat = new Intl.DateTimeFormat(options.locale === 'en' ? 'en-GB' : 'fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  // Once the visitor chose a moment, the clock shows a time of that moment.
  const tick = (): void => {
    const now = new Date();
    const chosenNow = chosenMoment();
    if (clock) clock.textContent = chosenNow ? CLOCK[chosenNow] : clockText(now);
    if (date) date.textContent = dateFormat.format(now);
  };
  tick();
  const clockTimer = window.setInterval(tick, 15_000);
  refresh();

  return {
    element,
    show,
    launch: (name, argument) => launch(name, argument),
    setLive(next) {
      if (next === isLive) return;
      isLive = next;
      // The screen takes the phones' taps only once the camera is at rest.
      if (options.mobile) element.style.pointerEvents = isLive ? 'auto' : 'none';
      element.toggleAttribute('data-screen-live', isLive && !options.mobile);
      if (!isLive) showMoments(false);
      if (!isLive && !isCrashing) {
        // The camera leaves the desk: the screen forgets what was opened.
        chosen = '';
        show('');
        closeAll();
        if (dialog) setDialog('');
      }
      refreshBin();
    },
    redrawn() {
      setDialog('');
      show('');
      window.clearTimeout(doneTimer);
      doneTimer = window.setTimeout(() => {
        setDialog('done');
      }, DONE_AFTER);
    },
    drawWallpaper() {
      const image = drawWallpaper();
      if (!image) return Promise.resolve();
      return Promise.race([
        image.decode().catch(() => undefined),
        new Promise<void>((resolve) => setTimeout(resolve, 1000)),
      ]);
    },
    dispose() {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(closeTimer);
      window.clearTimeout(doneTimer);
      window.clearTimeout(freezeTimer);
      for (const app of apps.values()) app.dispose?.();
      element.removeEventListener('click', tap);
      element.removeEventListener('click', choose);
      element.removeEventListener('pointerdown', raise);
      element.removeEventListener('pointerover', ahead);
      element.removeEventListener('wheel', wheel);
      window.clearInterval(clockTimer);
      links.removeEventListener('pointerout', leave);
      links.removeEventListener('pointerover', enter);
      links.removeEventListener('focusin', enter);
      links.removeEventListener('focusout', leave);
      element.remove();
    },
  };
}
