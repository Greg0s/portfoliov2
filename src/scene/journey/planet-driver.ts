/**
 * The planet on the opening and the ring, drawn live: in loops rendered at build where they play, else as the live
 * Three.js scene, else its image stays (`src/scene/planet/`). The journey owns the camera and the frame; this driver
 * owns what the planet needs on its own: loading it near the opening, measuring its first seconds, giving way to its
 * image when too slow or lost, letting it go past the middle of the journey, and keeping it for the next visit.
 */
import { RING } from './anchors';
import type { View } from './layout';
import { planetHandoff, type Handoff } from '../planet/handoff';
import { createLoops, loopsPlay, warmLoops } from '../planet/loops';
import type { LivePlanet } from '../planet/planet';
import { cancelRelief, modelData, startRelief } from '../planet/prepare';
import { keepPlanet, takePlanet } from '../keep';
import { drawsInSoftware, frameSampler, isSlow, markSlow, type FrameSampler } from '../quality';
import { lowerResolution } from '../resolution';
import { withBase } from '../../lib/url';

/** Past this progress, near the ring, a planet not loaded yet is not loaded any more: it stays while the ring shows. */
export const PLANET_KEEP = RING + 0.02;
/** Past this progress, toward the contact, the planet is let go, so that its GPU memory is free before the office. */
const PLANET_FREE = RING + 0.2;
/** The planet's blur, in px, past which it is only a blurred light: the image shows instead. */
const PLANET_SHARP = 3;

const LOOPS_BASE = withBase('/images/planet/loops/');

/** What `?planete=` asks for: `live`, `images`, `echarpe`, or nothing. */
const askedPlanet = (): string | null => new URLSearchParams(location.search).get('planete');

/** Whether the planet shows in loops, once `drawsInSoftware()` can tell. */
function takesLoops(asked: string | null): boolean {
  // Forced, they play even drawn in software.
  return asked === 'images' || asked === 'echarpe' || (asked !== 'live' && !drawsInSoftware());
}

/**
 * Starts loading what the planet shows with first (its still and its scarf), before the journey starts: the opening
 * waits for them in the dark.
 */
export function warmPlanet(): void {
  const box = document.querySelector<HTMLElement>('.planet-image');
  if (box && takesLoops(askedPlanet())) warmLoops({ base: LOOPS_BASE, size: box.offsetWidth });
}

/** What the driver reads from the journey, and tells it. */
export interface PlanetDriverDeps {
  /** The planet's box on the opening, which the live planet's canvas joins; none, the planet keeps its image. */
  container: HTMLElement | null;
  /** Whether the journey draws in WebGL at all (`?gl=0` or no WebGL: the image stays). */
  webgl: boolean;
  /** Frozen time (`?still=1`): the wind does not blow. */
  still: boolean;
  view: () => View;
  /** The planet's size on the opening, in px. */
  size: () => number;
  isStopped: () => boolean;
  /** Whether the journey stops to keep its scenes for the next visit of the home. */
  isKeeping: () => boolean;
  /** Whether the planet may start loading: the stars told whether there is a GPU, or the visit already moves. */
  canLoad: () => boolean;
  /** Whether the ring's probe (`?mesure=anneau`) leaves the planet out. */
  isProbing: () => boolean;
  /** Starts the weightless motions around the planet, as it moves on screen. */
  startAmbient: () => void;
  requestRedraw: () => void;
  /** The planet's programs linked slowly: the live office, with five times as many, would turn out too slow too. */
  onLinkedSlowly: () => void;
}

export interface PlanetDriver {
  /** Draws the live planet when it shows, loads it near the opening and lets it go past the middle. */
  draw: (now: number, u: number, blur: number) => void;
  /**
   * Between the frames drawn at rest, draws the wind in the scarf alone; says whether the rest should be drawn with it
   * (`LivePlanet.render`).
   */
  blow: (now: number) => boolean;
  /** Lets the live planet go, or keeps it for the next visit of the home. */
  free: (keep?: boolean) => void;
  /** Fits the live planet to the planet's size after a layout. */
  resize: () => void;
  /** Whether the live planet is still to be put together here (not live yet, not found too slow, not failed). */
  isComing: () => boolean;
  /** Whether the live planet is being put together right now. */
  isPreparing: () => boolean;
  /** Whether the planet's first seconds on screen are being measured. */
  isMeasuring: () => boolean;
}

export function createPlanetDriver(deps: PlanetDriverDeps): PlanetDriver {
  const html = document.documentElement;
  // It loads as the journey starts, once the stars tell whether the device has a GPU, while the camera is near the
  // opening: the arrival already lights it up live, its wind blowing from its first frame (Grégoire, 11 November 2026).
  let livePlanet: LivePlanet | null = null;
  let handoff: Handoff | null = null;
  let isPlanetLoading = false;
  /** Whether the live planet could not be made (no WebGL 2, no model): its image stays. */
  let didPlanetFail = false;
  let lastPlanetDraw = 0;
  // Its first seconds on screen are measured: kept too slow, it gives way to its image for the rest of the visit.
  let planetSampler: FrameSampler | null = null;
  // `?planete=live` keeps it whatever the rate, for tests and captures on machines without a GPU.
  const planetParam = askedPlanet();
  const isPlanetForced = planetParam === 'live';
  // The planet in loops, rendered at build from the live scene (`src/scene/planet/loops.ts`), wherever they play
  // (Grégoire, 24 November 2026): no model, no Three.js, the same picture. Where they cannot play (Safari), the live
  // planet loads as before; `?planete=live` forces it. `?planete=images` (`echarpe`: the scarf alone) forces the
  // loops, even drawn in software (`takesLoops()`).
  const canUsePlanetLoops = !isPlanetForced;
  let didLoopsFail = false;
  // A former visit found the live planet too slow: the loops still play, the live planet would not.
  let isPlanetSlow = !isPlanetForced && !canUsePlanetLoops && isSlow('planet');

  const PLANET_MODEL = withBase('/models/petit-prince.glb');

  function loadPlanet(): void {
    if (isPlanetLoading || didPlanetFail || !deps.container) return;
    const container = deps.container;
    isPlanetLoading = true;
    // The planet of a former visit of the home, if any: ready at once.
    const kept = takePlanet();
    // Drawn in software, the image stays (below), unless the loops are asked for.
    if (canUsePlanetLoops && !didLoopsFail && (kept || takesLoops(planetParam))) {
      loadLoops(container, kept);
      return;
    }
    // Drawn in software (a machine without a GPU, Lighthouse's), the image stays, and nothing more is downloaded.
    if (!kept && !isPlanetForced && drawsInSoftware()) {
      isPlanetLoading = false;
      isPlanetSlow = true;
      markSlow('planet');
      return;
    }
    // Its model downloads and its relief builds while Three.js and the planet's code still load.
    if (!kept) {
      void modelData(PLANET_MODEL).catch(() => undefined);
      startRelief(deps.view().mobile);
    }
    void import('../planet/planet')
      .then(async ({ createPlanet, SlowRenderer }) => {
        if (kept) {
          container.append(kept.canvas);
          kept.resize(deps.size(), deps.view().mobile);
        }
        const created =
          kept ??
          (await createPlanet(container, {
            modelUrl: PLANET_MODEL,
            forced: isPlanetForced,
            mobile: deps.view().mobile,
            size: deps.size(),
          }).catch((error: unknown) => {
            if (error instanceof SlowRenderer) {
              isPlanetSlow = true;
              markSlow('planet');
            }
            throw error;
          }));
        if (created.isLost()) {
          created.dispose();
          throw new Error('The planet lost its WebGL context.');
        }
        if (deps.isStopped() || !isPlanetLoading) {
          // Ready as the home is left: kept for the way back.
          if (deps.isStopped() && deps.isKeeping()) keepPlanet(created);
          else created.dispose();
          return;
        }
        // Its programs linked slowly: the live office would link five times as many, seconds of halting frames on the
        // ring, and turn out too slow anyway.
        if (!kept && created.linksSlowly) deps.onLinkedSlowly();
        livePlanet?.dispose();
        livePlanet = created;
        created.whenLost(onPlanetLost);
        handoff = planetHandoff(container, created.canvas);
        planetSampler = isPlanetForced ? null : frameSampler();
        performance.mark('journey:planet-ready');
        deps.requestRedraw();
      })
      .catch(() => {
        // Without WebGL or the model, the fallback image stays (and a relief started ahead is let go).
        cancelRelief();
        if (!deps.isStopped() && isPlanetLoading) didPlanetFail = true;
      });
  }

  /** The planet in loops; where they cannot play, the live planet loads at the next frame. */
  function loadLoops(container: HTMLElement, kept: LivePlanet | null): void {
    void Promise.resolve()
      .then(async () => {
        if (kept) container.append(kept.canvas);
        else if (!(await loopsPlay())) throw new Error('The loops do not play here.');
        const created =
          kept ??
          (await createLoops(container, {
            base: LOOPS_BASE,
            size: deps.size(),
            scarfOnly: planetParam === 'echarpe',
          }));
        if (deps.isStopped() || !isPlanetLoading) {
          if (deps.isStopped() && deps.isKeeping()) keepPlanet(created);
          else created.dispose();
          return;
        }
        livePlanet?.dispose();
        livePlanet = created;
        created.whenLost(onPlanetLost);
        handoff = planetHandoff(container, created.canvas);
        planetSampler = null;
        performance.mark('journey:planet-ready');
        deps.requestRedraw();
      })
      .catch(() => {
        didLoopsFail = true;
        isPlanetLoading = false;
        if (!isPlanetForced && isSlow('planet')) isPlanetSlow = true;
      });
  }

  /**
   * The planet's WebGL context is lost (the GPU taken back while the tab was away, a driver's reset): its image comes
   * back at once, and the planet is put together again, once. Lost again, the image stays for the rest of the page.
   */
  let planetLosses = 0;
  function onPlanetLost(): void {
    if (deps.isStopped() || !livePlanet) return;
    planetLosses += 1;
    planetSampler = null;
    freePlanet();
    if (planetLosses > 1) didPlanetFail = true;
    deps.requestRedraw();
  }

  function freePlanet(keep = false): void {
    isPlanetLoading = false;
    handoff?.reset();
    // Kept, it answers to the journey that takes it back (`src/scene/keep.ts` lets go of one lost meanwhile).
    livePlanet?.whenLost(null);
    if (keep && livePlanet) keepPlanet(livePlanet);
    else livePlanet?.dispose();
    livePlanet = null;
    handoff = null;
    delete html.dataset.planet;
  }

  /**
   * Tells the arrival (`src/motion/arrival.ts`), which waits in the dark for it, once whether the planet shows live or
   * keeps its image: so that it lights up already moving (Grégoire, 16 November 2026).
   */
  function settlePlanet(state: 'live' | 'image'): void {
    html.dataset.planetSettled ??= state;
  }

  /** Draws the live planet when it shows, loads it near the opening and lets it go past the middle. */
  function drawPlanet(now: number, u: number, blur: number): void {
    if (!deps.webgl || isPlanetSlow || didPlanetFail) {
      settlePlanet('image');
      return;
    }
    if (u > PLANET_FREE) {
      if (isPlanetLoading) freePlanet();
      return;
    }
    if (!livePlanet || !handoff) {
      // A planet kept from a former visit of the home is ready: it comes back at once.
      if (deps.canLoad() && u <= PLANET_KEEP) loadPlanet();
      return;
    }
    const previousDraw = lastPlanetDraw;
    const delta = !deps.still && previousDraw > 0 ? Math.min(100, now - previousDraw) : 0;
    lastPlanetDraw = now;
    const isHandoffDrawing = handoff.update(blur < PLANET_SHARP, now);
    html.dataset.planet = handoff.state();
    if (isHandoffDrawing) settlePlanet('live');
    if (!isHandoffDrawing || deps.isProbing()) return;
    // The planet moves from its first frame on screen, and the weightless motions around it with it.
    if (!deps.still) deps.startAmbient();
    livePlanet.render(delta);
    if (planetSampler && previousDraw > 0) {
      // Measured at every frame, not at the resting pace.
      deps.requestRedraw();
      const verdict = planetSampler.add(now - previousDraw);
      if (verdict === 'fast') planetSampler = null;
      else if (verdict === 'lagging' && lowerResolution(window.devicePixelRatio || 1, deps.view().mobile)) {
        // Lagging: first a little less resolution on a dense screen, measured afresh.
        livePlanet.resize(deps.size(), deps.view().mobile);
        planetSampler.reset();
      } else if (verdict === 'slow') {
        // Only the planet gives way, to its image: the journey has its own measure, and turns to the list only when
        // its own frames stay too slow (main spec §6.3).
        isPlanetSlow = true;
        markSlow('planet');
        freePlanet();
      }
    }
  }

  /**
   * Between the frames drawn at rest (20 a second), the live planet alone draws the wind in its scarf, which moves
   * too much to be drawn less often than the screen.
   */
  function blowPlanet(now: number): boolean {
    if (!livePlanet || !handoff || deps.still || lastPlanetDraw <= 0 || deps.isProbing()) return false;
    if (handoff.state() === 'image') return false;
    const wasDrawn = livePlanet.render(Math.min(100, now - lastPlanetDraw));
    lastPlanetDraw = now;
    return wasDrawn;
  }

  return {
    draw: drawPlanet,
    blow: blowPlanet,
    free: freePlanet,
    resize: () => {
      livePlanet?.resize(deps.size(), deps.view().mobile);
    },
    isComing: () => deps.webgl && !isPlanetSlow && !didPlanetFail && !livePlanet,
    isPreparing: () => isPlanetLoading && !livePlanet && !isPlanetSlow && !didPlanetFail,
    isMeasuring: () => planetSampler !== null,
  };
}
