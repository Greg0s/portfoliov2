/**
 * The office at the end of the journey, the contact's scene (office spec): its live scene on a computer, its layers on
 * a phone, when too slow or without WebGL, and to play the arrival when the live scene is not ready. The journey owns
 * the camera and the frame; this driver owns the office's own life: when it gets ready, what stands in for it, how it
 * is measured, replaced, kept for the next visit, and the time-lapse to another moment asked at the screen's clock.
 */
import { anchors, RING } from './anchors';
import type { View } from './layout';
import { carryOver, keepMoment, MOMENT_EVENT, type MomentAsked } from '../office/moment-choice';
import type { OfficeScene } from '../office/live';
import type { OfficeView } from '../office/view';
import { hasKept, keepOffice, takeOffice, type KeptOffice } from '../keep';
import { frameSampler, isSlow, markSlow, type FrameSampler } from '../quality';
import { lowerResolution } from '../resolution';
import { asMoment, type Moment } from '../time';
import { withBase } from '../../lib/url';

/** Where the office starts getting ready: the first project (from the opening on a computer, see `isEarly`). */
const OFFICE_START = anchors[1] ?? 0.1;
/** On a computer, how long after the ambient motions start the office starts getting ready at the opening, in ms. */
const OFFICE_EARLY_DELAY = 2500;
/** Not ready by the middle of the journey (the ring), its layers get ready too. */
const OFFICE_WARM = RING;
/** How long the live office gets to be ready before its layers get ready too, in ms. */
const STAND_IN_DELAY = 2500;
/** How long the time-lapse from one moment to another lasts, in ms (office spec §6). */
const TIMELAPSE_MS = 3600;

/** What the driver reads from the journey, and tells it. */
export interface OfficeDriverDeps {
  /** The contact's office box, which the scene's canvas and HTML join; none, the office keeps its still image. */
  container: HTMLElement | null;
  /** Whether the journey draws in WebGL at all: without it, the office is its layers. */
  webgl: boolean;
  /** Frozen time (`?still=1`). */
  still: boolean;
  view: () => View;
  isStopped: () => boolean;
  /** Whether the journey stops to keep its scenes for the next visit of the home. */
  isKeeping: () => boolean;
  /** Where the camera is, and where the scroll is, as progress from 0 to 1. */
  current: () => number;
  target: () => number;
  /** How far the arrival at the office is, from 0 to 1, with the camera at `u`. */
  arrivalAt: (u: number) => number;
  /** Whether `u` is past the ring, toward the contact. */
  pastRing: (u: number) => boolean;
  /** Whether the live planet is still to be put together: the ring shows it, so it comes before the office. */
  isPlanetComing: () => boolean;
  /** Whether the live planet's first seconds on screen are being measured. */
  isPlanetMeasuring: () => boolean;
  /** Whether the live planet is being put together right now. */
  isPlanetPreparing: () => boolean;
  hasAmbientStarted: () => boolean;
  requestRedraw: () => void;
  /** Draws a frame at once: the incoming office is placed before its time-lapse starts. */
  drawNow: () => void;
}

export interface OfficeDriver {
  /** Prepares the office when it is due, draws it while the contact shows, measures it, puts its layers in its place. */
  draw: (now: number, u: number, arrival: number, planet: readonly [number, number]) => void;
  /** Lets the office go, or keeps it for the next visit of the home. */
  free: (keep?: boolean) => void;
  /** Fits the office to the screen's new height (its framing stays). */
  resize: () => void;
  /** After a new layout: an office getting ready for the other framing is prepared again, else it is resized. */
  relayout: () => void;
  /** Starts getting the office ready now, unless it is there or could not be made: a visitor heads for the contact. */
  loadNow: () => void;
  /** How far the contact's text has come in, from 0 to 1, when the office draws it; null while its image shows. */
  textK: () => number | null;
  /** Whether the office or the one a time-lapse leaves still moves (its head, its sweep). */
  isBusy: () => boolean;
  /** Whether a scene is getting ready in a way that holds frames (the live office, or a replacement under way). */
  isPreparing: () => boolean;
  /** Whether the live office is still getting ready, not found too slow: worth waiting for at the arrival. */
  isComing: () => boolean;
  /** Whether the arrival should wait for the office: it is coming, and no layers stand by to play the arrival. */
  isArrivalWaiting: () => boolean;
  /** The planet's programs linked slowly: unless the live office is asked for or on its way, its layers show. */
  markSlowFromPlanet: () => void;
  /** Stops listening for the moments asked at the screen's clock. */
  stopListening: () => void;
}

export function createOfficeDriver(deps: OfficeDriverDeps): OfficeDriver {
  const html = document.documentElement;
  // It is prepared from the first project on (from the opening on a computer, at once on `#contact`), and drawn while the
  // contact shows. Its first seconds on screen are measured: lagging, it first draws at a little less resolution on a
  // dense screen; kept too slow, it gives way to its layers, which also stand in without WebGL, and for the arrival
  // when it is still not ready. A phone's office is its layers from the start (`layersOnly`).
  let ambientAt = 0;
  // `?office=live` keeps the live office whatever the rate, a phone's too; `?office=layers` shows the layers.
  const officeMode = new URLSearchParams(location.search).get('office');
  /**
   * Whether the office is its layers on this screen from the start: a phone's (Grégoire, 24 November 2026). The head
   * follows only a mouse, so at rest a phone's live office shows the very picture its layers show, and only the
   * backing through the window differs, for half a second of the arrival. Its preparation held the ring (1.6 s of long
   * frames over 12 s on a phone slowed 4 times, against 0.13 s for the layers), and it drew half a million triangles a
   * frame during the arrival. A phone then loads neither its code nor the planet's model for the rose.
   */
  const layersOnly = (): boolean => deps.view().mobile && officeMode !== 'live';
  let officeView: OfficeView | null = null;
  let isOfficeLoading = false;
  /** Whether the office getting ready is its layers: decoding their pictures holds no frame. */
  let isOfficeLoadingLayers = false;
  let officeSampler: FrameSampler | null = null;
  let isOfficeSlow = officeMode === 'layers' || !deps.webgl || (officeMode !== 'live' && isSlow('office'));
  let didOfficeFail = false;
  let lastOfficeDraw = 0;
  /** The arrival the office was last drawn at: a jump away from the contact still draws it once, gone. */
  let drawnArrival = 0;
  // The office a moment's time-lapse leaves, drawn under the sweep until it is gone.
  let setting: OfficeView | null = null;
  let officeFraming = '';
  /** What the live office's view draws: its scene's framing, moment and kind, for keeping it. */
  let officeScene: Omit<KeptOffice, 'scene'> = { framing: 'desktop', moment: 'crepuscule', kind: 'live' };
  /** The layers, ready to play the arrival if it comes before the live office, and what stops the live office then. */
  let standIn: OfficeView | null = null;
  let isStandInLoading = false;
  let officeAbort: AbortController | null = null;
  /** When the live office started getting ready, in ms. */
  let officeStartedAt = 0;
  /**
   * Whether the office getting ready is the one kept from the page before (`src/scene/keep.ts`): it comes back at once,
   * so its layers are not prepared meanwhile. Laid in the section, they would show their warm-up draws, the arrival's
   * steps, in front of the visitor already at the contact (the language switch there).
   */
  let isOfficeFromKept = false;

  function loadOffice(): void {
    if (isOfficeLoading || !deps.container) return;
    const host = deps.container;
    isOfficeLoading = true;
    officeStartedAt = performance.now();
    isOfficeFromKept = hasKept().office !== null;
    officeFraming = deps.view().mobile ? 'mobile' : 'desktop';
    const shouldUseLayers = isOfficeSlow || layersOnly();
    isOfficeLoadingLayers = shouldUseLayers;
    const moment = asMoment(html.dataset.moment);
    const abort = new AbortController();
    officeAbort = abort;
    // Out of the frame: preparing reads the section's size, which would force a layout in the middle of a frame.
    // The layers' module imports no three.js: a phone never loads the live scene's code, which a computer fetches at
    // once. (One import or the other in a single expression would preload what both need, whichever is taken.)
    if (!shouldUseLayers) void import('../office/warmup');
    void new Promise((resolve) => setTimeout(resolve))
      .then(() => import('../office/warmup-layers'))
      .then(async ({ prepareLayersScene, viewOffice, framingOf }) => {
        const framing = framingOf(host.clientWidth);
        // The scene of a former visit of the home, if it fits: only its HTML is laid again.
        let kind: 'live' | 'layers' = shouldUseLayers ? 'layers' : 'live';
        const kept = takeOffice(framing, moment, kind);
        // Let go for not fitting, or lost: the office is made afresh, and its layers may then be needed.
        isOfficeFromKept = kept !== null;
        const live = async (): Promise<OfficeScene> => {
          const { prepareOfficeScene, SlowOffice } = await import('../office/warmup');
          return prepareOfficeScene(host, {
            modelUrl: withBase('/models/petit-prince.glb'),
            moment,
            still: deps.still,
            forced: officeMode === 'live',
            signal: abort.signal,
          }).catch((error: unknown) => {
            if (error instanceof SlowOffice) {
              isOfficeSlow = true;
              markSlow('office');
              kind = 'layers';
              return prepareLayersScene(host, host, { moment });
            }
            throw error;
          });
        };
        const made: OfficeScene =
          kept ?? (await (shouldUseLayers ? prepareLayersScene(host, host, { moment }) : live()));
        /** Whether the home was left meanwhile: the scene is kept for the way back, or let go. */
        const left = (scene: OfficeScene): boolean => {
          if (!deps.isStopped() && isOfficeLoading && !abort.signal.aborted) return false;
          if (deps.isStopped() && deps.isKeeping()) keepOffice({ scene, framing, moment, kind });
          else scene.dispose();
          return true;
        };
        if (left(made)) return;
        // Its context lost on the way (see `onOfficeLost`): its layers are prepared instead, at the next frame.
        const gone = (): boolean => {
          if (!made.isLost()) return false;
          isOfficeLoading = false;
          officeAbort = null;
          isOfficeSlow = true;
          deps.requestRedraw();
          return true;
        };
        if (gone()) {
          made.dispose();
          return;
        }
        const created = await viewOffice(host, host, made, { moment, still: deps.still, kept: kept !== null });
        if (left(made)) {
          created.release();
          return;
        }
        if (gone()) {
          created.dispose();
          return;
        }
        made.whenLost(onOfficeLost);
        officeScene = { framing, moment, kind };
        // Ready before the arrival: the layers standing by are no longer needed.
        freeStandIn();
        officeView = created;
        // Only the live scene is measured: its layers are what it would give way to.
        officeSampler = kind === 'layers' || officeMode === 'live' ? null : frameSampler();
        html.dataset.office = 'live';
        // Which one draws it, for the measurement run: the live scene or its layers.
        html.dataset.officeScene = kind;
        performance.mark('journey:office-ready');
        deps.requestRedraw();
      })
      .catch(() => {
        // Stopped for its layers, which play the arrival.
        if (abort.signal.aborted) return;
        isOfficeLoading = false;
        // Without the model, the worker or the layers, the still image stays, for the rest of the page.
        didOfficeFail = true;
      });
  }

  /** The layers' framing and moment, when they take the live office's place: what keeping them needs. */
  let standInScene: Omit<KeptOffice, 'scene'> = officeScene;

  /** Gets the layers ready to play the arrival in place of the live office, if it comes first. */
  function loadStandIn(): void {
    if (standIn || isStandInLoading || !deps.container || (isOfficeLoading && isOfficeFromKept)) return;
    const host = deps.container;
    isStandInLoading = true;
    const moment = asMoment(html.dataset.moment);
    void import('../office/warmup-layers')
      .then(({ prepareLayers, framingOf }) => {
        standInScene = { framing: framingOf(host.clientWidth), moment, kind: 'layers' };
        return prepareLayers(host, host, { moment, still: deps.still });
      })
      .then((created) => {
        if (deps.isStopped() || !isStandInLoading || officeView) {
          created.dispose();
          return;
        }
        isStandInLoading = false;
        standIn = created;
      })
      .catch(() => {
        isStandInLoading = false;
      });
  }

  function freeStandIn(): void {
    isStandInLoading = false;
    standIn?.dispose();
    standIn = null;
  }

  function freeOffice(keep = false): void {
    isOfficeLoading = false;
    // Kept, a preparation under way goes on, for the way back.
    if (!keep) officeAbort?.abort();
    officeAbort = null;
    freeStandIn();
    if (keep && officeView) {
      const scene = officeView.release();
      // Kept, it answers to the journey that takes it back (`src/scene/keep.ts` lets go of one lost meanwhile).
      scene.whenLost(null);
      keepOffice({ scene, ...officeScene });
    } else officeView?.dispose();
    officeView = null;
    officeSampler = null;
    if (html.dataset.office === 'live') html.dataset.office = 'near';
  }

  /**
   * The live office's WebGL context is lost (the GPU taken back while the tab was away, a driver's reset): its shadows
   * and environments are gone for good, so its layers take over, for the rest of the page only (nothing says the
   * device is slow). On screen, they are drawn where the arrival is; away from the contact, they are prepared when the
   * office is next asked for.
   */
  function onOfficeLost(): void {
    if (deps.isStopped() || !officeView || officeScene.kind !== 'live') return;
    isOfficeSlow = true;
    officeSampler = null;
    const arrival = deps.arrivalAt(deps.current());
    if (arrival > 0) replaceOffice(arrival);
    else freeOffice();
    deps.requestRedraw();
  }

  /** What played the first arrival of the page, and when, for the measurement run: the live office, its layers or its image. */
  function arrivedWith(scene: string): void {
    html.dataset.officeArrival = scene;
    performance.mark('journey:arrival');
  }

  /**
   * Prepares the office from the first project on, its layers too if it is not ready by the middle of the journey, and
   * draws it while the contact shows. `planet` is where the journey's planet is on screen, for the office's light.
   */
  function drawOffice(now: number, u: number, arrival: number, planet: readonly [number, number]): void {
    if (!officeView) {
      // An office kept from a former visit of the home has nothing left to link: it comes back at once.
      if (hasKept().office && !didOfficeFail) loadOffice();
      // While the planet measures its first seconds on screen, the office's links would count against it.
      const isPlanetMeasured =
        deps.isPlanetMeasuring() && html.dataset.planet !== undefined && html.dataset.planet !== 'image';
      // On a computer, it starts at the opening already, a little after the opening's arrival has played (the page's own
      // load comes first), once the planet is ready:
      // the visitor going fast through the projects then never meets its preparation.
      if (ambientAt === 0 && deps.hasAmbientStarted()) ambientAt = now;
      const isEarly =
        !deps.view().mobile &&
        ambientAt > 0 &&
        now - ambientAt > OFFICE_EARLY_DELAY &&
        !(deps.isPlanetPreparing() && deps.webgl);
      const from = isEarly ? 0 : OFFICE_START - 0.01;
      // On the ring, the planet, which shows there, is put together first: back from a case study, the planet, the
      // office and its layers all got ready at once, and held the ring's first seconds (Grégoire, 4 November 2026). A
      // visitor heading for the contact gets the office at once (see the frame loop). A phone's layers wait for
      // nothing: decoding their pictures holds no frame, and the contact is one swipe from the ring.
      const isDue = layersOnly()
        ? u >= from
        : !deps.isPlanetComing() && (u >= OFFICE_WARM - 0.01 || (u >= from && !isPlanetMeasured));
      if (!didOfficeFail && isDue) loadOffice();
      // Its layers get ready too only if the live office is slow to come: a few seconds after it started, or as soon
      // as the visitor heads for the contact. They then play the arrival rather than a loading pause. (A phone's office
      // is its layers already.)
      if (
        u >= OFFICE_WARM - 0.01 &&
        !isOfficeSlow &&
        !layersOnly() &&
        officeMode !== 'live' &&
        isOfficeLoading &&
        (deps.pastRing(deps.target()) || now - officeStartedAt > STAND_IN_DELAY)
      ) {
        loadStandIn();
      }
      if (arrival <= 0) return;
      if (!html.dataset.officeArrival) arrivedWith(standIn ? 'layers' : 'image');
      if (!standIn) return;
      // The arrival comes before the live office: its layers play it, and stay for the rest of the page. Its programs
      // are now in the browser's cache, so the next visit prepares it much faster.
      officeAbort?.abort();
      officeView = standIn;
      officeScene = standInScene;
      standIn = null;
      html.dataset.office = 'live';
      html.dataset.officeScene = 'layers';
    } else if (arrival > 0 && !html.dataset.officeArrival) {
      arrivedWith(html.dataset.officeScene ?? 'live');
    }
    const previousDraw = lastOfficeDraw;
    lastOfficeDraw = now;
    // While the layers get ready to take over, the live office stays as it is.
    if (isOfficeReplacing) return;
    // Away from the contact, the office is drawn no more, but once, gone: a jump from the contact to the ring (the
    // header's link) passes no frame in between, and the screen, the bin and the pictures' links, still live, took the
    // mouse over the ring's cards (Grégoire's report of 7 December 2026).
    const wasShown = drawnArrival > 0;
    drawnArrival = arrival;
    if (arrival <= 0 && !wasShown) return;
    officeView.update(arrival, now, previousDraw ? now - previousDraw : 16, planet);
    setting?.update(arrival, now, previousDraw ? now - previousDraw : 16, planet);
    if (officeSampler && previousDraw > 0 && arrival > 0) {
      deps.requestRedraw();
      const verdict = officeSampler.add(now - previousDraw);
      if (verdict === 'fast') officeSampler = null;
      else if (verdict === 'lagging' && lowerResolution(window.devicePixelRatio || 1, deps.view().mobile)) {
        // Lagging: first a little less resolution on a dense screen, measured afresh.
        officeView.resize();
        officeSampler.reset();
      } else if (verdict === 'slow') {
        // Too slow: the layers take over, from the same point of the arrival.
        isOfficeSlow = true;
        markSlow('office');
        officeSampler = null;
        replaceOffice(arrival);
      }
    }
  }

  /**
   * Puts the layers in place of the live office, on screen: the live office stays, still, until the layers are drawn
   * where the arrival is, then goes. Freed first, the office would vanish and come back, and the layers' warming draws
   * (the arrival's start, its fades and its end) would blink on screen.
   */
  let isOfficeReplacing = false;
  function replaceOffice(arrival: number): void {
    if (!deps.container || isOfficeReplacing) return;
    const host = deps.container;
    isOfficeReplacing = true;
    const moment = asMoment(html.dataset.moment);
    void import('../office/warmup-layers')
      .then(({ prepareLayers, framingOf }) => {
        standInScene = { framing: framingOf(host.clientWidth), moment, kind: 'layers' };
        return prepareLayers(host, host, { moment, still: deps.still, at: arrival });
      })
      .then((created) => {
        isOfficeReplacing = false;
        if (deps.isStopped() || !isOfficeLoading) {
          created.dispose();
          return;
        }
        officeView?.dispose();
        officeView = created;
        officeScene = standInScene;
        html.dataset.officeScene = 'layers';
        deps.requestRedraw();
      })
      .catch(() => {
        isOfficeReplacing = false;
      });
  }

  /**
   * The next moment comes over the scene as a sweep (office spec §6): from the top of the sky toward night, from the
   * horizon up toward the day.
   */
  function sweep(incoming: HTMLElement, next: Moment, ms: number): Animation {
    const isSweepingDown = next === 'nuit';
    const mask = `linear-gradient(${isSweepingDown ? 'to bottom' : 'to top'}, #000 38%, transparent 62%)`;
    for (const prefix of ['', '-webkit-']) {
      incoming.style.setProperty(`${prefix}mask-image`, mask);
      incoming.style.setProperty(`${prefix}mask-size`, '100% 300%');
      incoming.style.setProperty(`${prefix}mask-repeat`, 'no-repeat');
    }
    incoming.style.opacity = '1';
    const [from, to] = isSweepingDown ? ['0 100%', '0 0%'] : ['0 0%', '0 100%'];
    const animation = incoming.animate(
      [
        { maskPosition: from, webkitMaskPosition: from },
        { maskPosition: to, webkitMaskPosition: to },
      ] as Keyframe[],
      { duration: ms, easing: 'cubic-bezier(0.45, 0, 0.25, 1)', fill: 'forwards' },
    );
    void animation.finished.then(() => {
      for (const prefix of ['', '-webkit-'])
        ['mask-image', 'mask-size', 'mask-repeat'].forEach((name) => {
          incoming.style.removeProperty(`${prefix}${name}`);
        });
    });
    return animation;
  }

  /** The screens' clocks run through the hours to `to` (`HH:MM`), as in a time-lapse. */
  function raceClocks(host: HTMLElement, to: string, ms: number): void {
    const clocks = [...host.querySelectorAll<HTMLElement>('.office-screen [data-clock]')];
    const [h = 0, m = 0] = (clocks[0]?.textContent ?? '').split(':').map(Number);
    const start = h * 60 + m;
    const [th = 0, tm = 0] = to.split(':').map(Number);
    const span = (th * 60 + tm - start + 1440) % 1440;
    const t0 = performance.now();
    const tick = (now: number): void => {
      const t = Math.min(1, (now - t0) / ms);
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      const at = Math.round(start + span * e) % 1440;
      const text = `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`;
      for (const clock of clocks) clock.textContent = text;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /**
   * The visitor asks for another moment at the screen's clock (office spec §6). The office at that moment is prepared
   * behind the one on screen, hidden (`.office-live.outgoing ~ .office-live`), its pictures decoded and drawn where it
   * rests, leaning as the one on screen leans; then it fades in over it for 1.6 s, on the compositor, and the former
   * office goes once covered. Nothing on screen is ever unplaced or blank, so nothing blinks. A computer keeps its live
   * office, made afresh at that moment (a second or so); a computer already on its layers takes those of that moment.
   * The visitor's choice holds for the visit (`keepMoment`), kept before the new office is made, whose clock shows it;
   * the hour that turns during the visit (6 am, noon, 8 pm) plays the same change, kept for nothing.
   */
  function switchMoment(next: Moment, chosen: boolean, clock: string | null): boolean {
    if (!deps.container || isOfficeReplacing || !officeView || asMoment(html.dataset.moment) === next) return false;
    const host = deps.container;
    const outgoing = [...host.querySelectorAll<HTMLElement>(':scope > .office-live')].pop();
    if (!outgoing) return false;
    isOfficeReplacing = true;
    if (chosen) keepMoment(next);
    outgoing.classList.add('outgoing');
    const former = officeView;
    const isLive = officeScene.kind === 'live' && !layersOnly();
    void import('../office/warmup-layers')
      .then(async ({ prepareLayersScene, viewOffice, framingOf }) => {
        const framing = framingOf(host.clientWidth);
        let kind: 'live' | 'layers' = isLive ? 'live' : 'layers';
        const made = isLive
          ? await import('../office/warmup')
              .then(({ prepareOfficeScene }) =>
                prepareOfficeScene(host, {
                  modelUrl: withBase('/models/petit-prince.glb'),
                  moment: next,
                  still: deps.still,
                  forced: true,
                }),
              )
              .catch(() => {
                kind = 'layers';
                return prepareLayersScene(host, host, { moment: next });
              })
          : await prepareLayersScene(host, host, { moment: next });
        standInScene = { framing, moment: next, kind };
        if (kind === 'live') made.whenLost(onOfficeLost);
        carryOver();
        return viewOffice(host, host, made, { moment: next, still: deps.still, at: 1 });
      })
      .then(async (created) => {
        // The home was left meanwhile: the new office goes, the former one with the rest of the page.
        if (deps.isStopped()) {
          created.dispose();
          return;
        }
        const incoming = outgoing.nextElementSibling;
        html.dataset.moment = next;
        officeView = created;
        officeScene = standInScene;
        html.dataset.officeScene = standInScene.kind;
        isOfficeReplacing = false;
        deps.requestRedraw();
        deps.drawNow();
        if (incoming instanceof HTMLElement && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          // Two frames first, so that the incoming office is painted, hidden, before its fade starts.
          await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const fade = sweep(incoming, next, TIMELAPSE_MS);
          created.playIn(TIMELAPSE_MS, former.moment);
          // The former office keeps being drawn under the sweep: the head moves it still, and its sun sets.
          former.playOut(TIMELAPSE_MS, next);
          setting = former;
          if (clock) raceClocks(host, clock, TIMELAPSE_MS);
          await fade.finished.catch(() => undefined);
          setting = null;
          former.dispose();
          fade.cancel();
          incoming.style.removeProperty('opacity');
        } else {
          former.dispose();
        }
      })
      .catch(() => {
        outgoing.classList.remove('outgoing');
        isOfficeReplacing = false;
      });
    return true;
  }
  // The visitor's choice at the screen's clock, or the hour that turned (Base.astro): taken, the event is cancelled.
  const onMomentAsked = (event: Event): void => {
    const { moment, chosen: isChosen, clock } = (event as CustomEvent<MomentAsked>).detail;
    if (switchMoment(moment, isChosen, clock)) event.preventDefault();
  };

  window.addEventListener(MOMENT_EVENT, onMomentAsked);

  const isComing = (): boolean => isOfficeLoading && !officeView && !didOfficeFail && !isOfficeSlow;
  return {
    draw: drawOffice,
    free: freeOffice,
    resize: () => {
      officeView?.resize();
    },
    relayout: () => {
      // The office's framing follows the width: across the phone's limit, it is prepared again.
      if (isOfficeLoading && officeFraming !== (deps.view().mobile ? 'mobile' : 'desktop')) freeOffice();
      else officeView?.resize();
    },
    loadNow: () => {
      if (!officeView && !didOfficeFail) loadOffice();
    },
    textK: () => officeView?.state.textK ?? null,
    isBusy: () => (officeView?.busy() ?? false) || (setting?.busy() ?? false),
    isPreparing: () =>
      (isOfficeLoading && !officeView && !didOfficeFail && !isOfficeLoadingLayers) || isOfficeReplacing,
    isComing,
    isArrivalWaiting: () => isComing() && !standIn,
    markSlowFromPlanet: () => {
      if (officeMode === 'live' || isOfficeLoading) return;
      isOfficeSlow = true;
      markSlow('office');
    },
    stopListening: () => {
      window.removeEventListener(MOMENT_EVENT, onMomentAsked);
    },
  };
}
