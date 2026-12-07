/**
 * The loading pause's comet (Grégoire's choice of 30 November 2026, in place of the "Loading" pill): while the journey
 * pauses on the ring to let a scene finish getting ready (`root[data-loading]`, `journey.ts`, 0.6 to 3 s), a light
 * goes round the ring of projects along its line, one lap every 2.6 s, its tail behind it, and fades out where it is
 * once the pause ends. A short pause shows a quarter of a lap, a long one a lap or more: never cut short, it reads as a
 * moment of the sky rather than a sign that something loads.
 *
 * On a computer it sets off from the project in front. On a phone, whose ring runs far past the screen's sides, it sets
 * off from behind the planet, at the top of the ring, where it shows at once; and off the screen it hurries, its time
 * going to the arcs the visitor sees, so that it is never long out of sight (Grégoire, 30 November 2026).
 *
 * It moves by `transform` and `opacity` alone (Web Animations, run by the compositor), so that it keeps its pace while
 * the page finishes the scene it waits for. It lies over the ring's sky and the planet, under the cards.
 */

/** The ring's line as drawn, in CSS px, and the planet's disc (`Showcase.orbit`). */
export interface Orbit {
  x: number[];
  y: number[];
  z: number[];
  planet: { x: number; y: number; r: number } | null;
}

const LAP_MS = 2600;
/** The dots of the tail, each a little later on the same path, smaller and fainter. */
const TAIL = 14;
const TAIL_STEP_MS = 22;
const FADE_IN_MS = 250;
const FADE_OUT_MS = 550;
/** How much time a step of the line off the screen takes, against one on it. */
const OFF_SCREEN = 0.08;

/** The comet's lap: its path along the ring's line, timed, from where it sets off. */
function lap(orbit: Orbit, phone: boolean): Keyframe[] {
  const { x, y, z, planet } = orbit;
  const last = x.length - 1;
  // The line's first point is the ring's front, under the project in front; its middle, the back, behind the planet.
  const first = phone ? Math.round(last / 2) : 0;
  const at = (j: number): number => (first + j) % last;
  const seen = (k: number): boolean => {
    const px = x[k] ?? 0;
    const py = y[k] ?? 0;
    return px > -20 && px < innerWidth + 20 && py > -20 && py < innerHeight + 20;
  };
  const times = [0];
  for (let j = 1; j <= last; j += 1) times.push((times[j - 1] ?? 0) + (seen(at(j)) ? 1 : OFF_SCREEN));
  const total = times[last] ?? 1;
  return x.map((_, j) => {
    const k = at(j);
    const px = x[k] ?? 0;
    const py = y[k] ?? 0;
    const pz = z[k] ?? 0;
    // Hidden behind the planet's disc, as the ring's dust is.
    const isBehind = pz < 0 && planet !== null && Math.hypot(px - planet.x, py - planet.y) < planet.r * 0.94;
    // Brighter on the ring's front, as its dust is.
    const front = 0.55 + 0.45 * (0.5 + 0.5 * Math.cos((2 * Math.PI * k) / last));
    return {
      offset: (times[j] ?? 0) / total,
      transform: `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`,
      opacity: isBehind ? 0 : front,
    };
  });
}

/**
 * Plays the comet at each of the journey's loading pauses in `root`, in a layer just before `space` (over the ring's
 * sky and the planet, under the cards). Nothing plays with frozen time (`still`). Returns a function that stops it.
 */
export function startComet(
  root: HTMLElement,
  space: HTMLElement,
  orbit: () => Orbit | null,
  still: boolean,
): () => void {
  const layer = document.createElement('div');
  layer.className = 'comet-layer';
  layer.setAttribute('aria-hidden', 'true');
  space.before(layer);
  const phone = window.matchMedia('(width < 768px)');
  let comet: HTMLElement | null = null;
  let fading: Animation | null = null;

  function start(): void {
    const line = still ? null : orbit();
    if (!line) return;
    fading?.finish();
    const path = lap(line, phone.matches);
    comet = document.createElement('div');
    comet.className = 'comet';
    for (let i = TAIL; i >= 0; i -= 1) {
      const dot = document.createElement('span');
      dot.className = 'comet-dot';
      const glow = document.createElement('span');
      glow.className = i === 0 ? 'comet-head' : 'comet-tail';
      if (i > 0) {
        glow.style.opacity = (0.8 * (1 - i / (TAIL + 1))).toFixed(3);
        glow.style.scale = (0.9 - (0.6 * i) / TAIL).toFixed(3);
      }
      dot.append(glow);
      comet.append(dot);
      dot.animate(path, {
        duration: LAP_MS,
        delay: i * TAIL_STEP_MS,
        iterations: Infinity,
        easing: 'linear',
        fill: 'backwards',
      });
    }
    layer.append(comet);
    comet.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_IN_MS, easing: 'ease' });
  }

  function end(): void {
    const leaving = comet;
    if (!leaving) return;
    comet = null;
    fading = leaving.animate([{ opacity: getComputedStyle(leaving).opacity }, { opacity: 0 }], {
      duration: FADE_OUT_MS,
      easing: 'ease',
      fill: 'forwards',
    });
    fading.onfinish = () => {
      leaving.remove();
    };
  }

  let isOn = false;
  const observer = new MutationObserver(() => {
    const isLoading = root.hasAttribute('data-loading');
    if (isLoading === isOn) return;
    isOn = isLoading;
    if (isOn) start();
    else end();
  });
  observer.observe(root, { attributes: true, attributeFilter: ['data-loading'] });
  return () => {
    observer.disconnect();
    layer.remove();
    comet = null;
  };
}
