/**
 * The click hint (journey spec §5): on desktop, over the sharp card, the mouse becomes a light 96 px disc where "See
 * the project" is written; it grows in over 300 ms. Over a card beside it, the same disc holds an arrow, the way a
 * click turns the ring (30 November 2026). On touch screens the card shows a pill instead (CSS).
 *
 * Proposals (30 November 2026, for Grégoire to choose from, `?disque=1..10`; none or 0 is the disc as it is):
 * animations of the same disc (1 soft follow, 2 orbiting words, 3 bloom), other looks (4 glass, 5 outline, 6 pill),
 * other approaches (7 dot and label, 8 comet, 9 on the card itself, 10 a magnetic button on the card). The looks are
 * in `Home.astro` and `ProjectCard.astro`, under `html[data-disque]`; the motions are here.
 */

/** What the disc says: open the card in front, or bring the next or the previous one in front. */
export type DiscLabel = 'see' | 'next' | 'previous';

export interface DiscCursor {
  /** The mouse at (`x`, `y`), over a card (`card`, its link) that the hint tells about, or over none (`null`). */
  update(x: number, y: number, shown: DiscLabel | null, card?: HTMLElement | null): void;
}

/** The proposal asked for in the address, 0 for the disc as it is. */
export function discProposal(search: string): number {
  const asked = Number(new URLSearchParams(search).get('disque') ?? '0');
  return Number.isInteger(asked) && asked >= 0 && asked <= 10 ? asked : 0;
}

/** The proposals whose hint stands for the mouse, which hides under it; the others leave the mouse's own hand. */
const REPLACES_MOUSE = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
/** The proposals whose hint moves on its own, frame by frame, after the mouse. */
const ANIMATED = new Set([1, 7, 8, 10]);
/** The comet's tail: how many lights, and how long ago the last one was where the head is now (ms). */
const TAIL = 18;
const TAIL_SPAN = 280;

export function discCursor(element: HTMLElement): DiscCursor {
  const proposal = discProposal(location.search);
  const html = document.documentElement;
  if (proposal > 0) html.dataset.disque = String(proposal);
  let wasShown: DiscLabel | null = null;

  // Where the mouse is, and where the hint drawn is: the same, unless the proposal follows it with a lag.
  const mouse = { x: -1000, y: -1000 };
  const drawn = { x: -1000, y: -1000 };
  // The card under the mouse (proposals 9 and 10).
  let card: HTMLElement | null = null;
  let hinted: HTMLElement | null = null;
  // The comet's past places, newest first, with their time.
  const trail: { x: number; y: number; t: number }[] = [];
  const tailDots = [...element.querySelectorAll<HTMLElement>('.comet-tail-dot')];
  const tag = element.querySelector<HTMLElement>('.hint-tag');

  let frame = 0;
  let last = 0;

  function step(now: number): void {
    const delta = last > 0 ? Math.min(64, now - last) : 16;
    last = now;
    let moving = false;
    if (proposal === 1) {
      // A soft follow, with a time constant of 70 ms, that stretches the disc along its way.
      const k = 1 - Math.exp(-delta / 70);
      const dx = mouse.x - drawn.x;
      const dy = mouse.y - drawn.y;
      drawn.x += dx * k;
      drawn.y += dy * k;
      const speed = Math.hypot(dx, dy) * k * (16 / delta);
      const stretch = Math.min(0.32, speed / 90);
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      element.style.translate = `${drawn.x.toFixed(1)}px ${drawn.y.toFixed(1)}px`;
      element.style.setProperty('--stretch-angle', `${angle.toFixed(1)}deg`);
      element.style.setProperty('--stretch-x', (1 + stretch).toFixed(3));
      element.style.setProperty('--stretch-y', (1 - stretch * 0.55).toFixed(3));
      moving = Math.hypot(dx, dy) > 0.2;
    } else if (proposal === 7) {
      // The dot is the mouse; its label follows a little behind (a time constant of 110 ms).
      element.style.translate = `${mouse.x.toFixed(1)}px ${mouse.y.toFixed(1)}px`;
      const k = 1 - Math.exp(-delta / 110);
      drawn.x += (mouse.x - drawn.x) * k;
      drawn.y += (mouse.y - drawn.y) * k;
      if (tag) tag.style.translate = `${(drawn.x - mouse.x).toFixed(1)}px ${(drawn.y - mouse.y).toFixed(1)}px`;
      moving = Math.hypot(drawn.x - mouse.x, drawn.y - mouse.y) > 0.2;
    } else if (proposal === 8) {
      // The comet: its head is the mouse, its tail where the mouse was in the last 280 ms.
      element.style.translate = `${mouse.x.toFixed(1)}px ${mouse.y.toFixed(1)}px`;
      const head = trail[0];
      if (head?.x !== mouse.x || head.y !== mouse.y) trail.unshift({ x: mouse.x, y: mouse.y, t: now });
      while (trail.length > 2 && now - (trail[trail.length - 2]?.t ?? now) > TAIL_SPAN) trail.pop();
      tailDots.forEach((dot, i) => {
        const at = placeAt(trail, now - ((i + 1) / TAIL) * TAIL_SPAN, mouse);
        dot.style.translate = `${(at.x - mouse.x).toFixed(1)}px ${(at.y - mouse.y).toFixed(1)}px`;
      });
      // Once the mouse has stood still as long as the tail, the tail has gathered into the head.
      moving = now - (trail[0]?.t ?? now) < TAIL_SPAN + 32;
      if (!moving) trail.length = 1;
    } else if (proposal === 10) {
      // A magnetic button: it rests on the card (`restOn`), and leans a third of the way toward the mouse.
      const rest = restOn(card, wasShown);
      const want = rest
        ? { x: rest.x + (mouse.x - rest.x) * 0.3, y: rest.y + (mouse.y - rest.y) * 0.3 }
        : { x: drawn.x, y: drawn.y };
      const k = 1 - Math.exp(-delta / 90);
      drawn.x += (want.x - drawn.x) * k;
      drawn.y += (want.y - drawn.y) * k;
      element.style.translate = `${drawn.x.toFixed(1)}px ${drawn.y.toFixed(1)}px`;
      moving = Math.hypot(want.x - drawn.x, want.y - drawn.y) > 0.2 || wasShown !== null;
    }
    frame = moving || (wasShown !== null && proposal !== 7 && proposal !== 8) ? requestAnimationFrame(step) : 0;
    if (!frame) last = 0;
  }

  function wake(): void {
    if (!frame) frame = requestAnimationFrame(step);
  }

  // A press shows on the hint (proposals 1 and 3), and a click on the card in front sends it off (proposal 3).
  if (proposal === 1 || proposal === 3) {
    window.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && wasShown) element.classList.add('pressed');
    });
    window.addEventListener('pointerup', () => {
      if (element.classList.contains('pressed') && wasShown === 'see') element.classList.add('burst');
      element.classList.remove('pressed');
    });
  }

  return {
    update(x, y, shown, over = null) {
      mouse.x = x;
      mouse.y = y;
      card = shown ? over : null;
      if (shown && !ANIMATED.has(proposal)) element.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      if (shown && ANIMATED.has(proposal)) {
        // Appearing, the hint starts where it should be, rather than gliding there from where it last was.
        if (!wasShown) {
          const rest = proposal === 10 ? restOn(over, shown) : null;
          drawn.x = rest ? rest.x + (x - rest.x) * 0.3 : x;
          drawn.y = rest ? rest.y + (y - rest.y) * 0.3 : y;
          trail.length = 0;
          element.style.translate = `${drawn.x.toFixed(1)}px ${drawn.y.toFixed(1)}px`;
        }
        wake();
      }
      if (proposal === 9 || proposal === 10) {
        // The card under the mouse says what it does (proposal 9), or holds the button (proposal 10).
        const next = shown ? over : null;
        if (hinted !== next || (next && next.dataset.hint !== shown)) {
          if (hinted && hinted !== next) delete hinted.dataset.hint;
          if (next && shown) next.dataset.hint = shown;
          hinted = next;
        }
        // Beside, the ring's own arrow that way lights up (proposal 9, `showcase.css`).
        if (shown && shown !== 'see') html.dataset.cardHint = shown;
        else delete html.dataset.cardHint;
      }
      if (shown === wasShown) return;
      if (shown) element.classList.remove('burst');
      if (!shown) element.classList.remove('swap');
      // A new label replays its entrance (proposal 3): its animations take their other name, which restarts them.
      if (shown && wasShown && proposal === 3) element.classList.toggle('swap');
      element.classList.toggle('on', shown !== null && proposal !== 9);
      // The disc stands for the mouse: the arrow hides under it, over any card (`ProjectCard.astro`).
      html.toggleAttribute('data-disc', shown !== null && REPLACES_MOUSE.has(proposal));
      // Hidden, the disc keeps its content while it fades out.
      if (shown) element.dataset.label = shown;
      wasShown = shown;
    },
  };
}

/**
 * Where the magnetic button rests on `card`: near its bottom right corner for the card in front, where phones show their
 * pill; near the middle of its bottom edge for a card beside it.
 */
function restOn(card: HTMLElement | null, shown: DiscLabel | null): { x: number; y: number } | null {
  if (!card || !shown) return null;
  const box = card.getBoundingClientRect();
  if (shown !== 'see') return { x: box.left + box.width / 2, y: box.bottom - Math.min(48, box.height * 0.28) };
  const inset = Math.min(64, box.height * 0.22);
  return { x: box.right - inset, y: box.bottom - inset };
}

/** Where the mouse was at `time`, along its past places (newest first); where it is, before them. */
function placeAt(
  trail: readonly { x: number; y: number; t: number }[],
  time: number,
  now: { x: number; y: number },
): { x: number; y: number } {
  const newest = trail[0];
  if (!newest || time >= newest.t) return newest ?? now;
  for (let i = 0; i < trail.length - 1; i++) {
    const newer = trail[i];
    const older = trail[i + 1];
    if (!newer || !older) break;
    if (older.t <= time) {
      const span = newer.t - older.t;
      const k = span > 0 ? Math.min(1, (time - older.t) / span) : 0;
      return { x: older.x + (newer.x - older.x) * k, y: older.y + (newer.y - older.y) * k };
    }
  }
  const oldest = trail[trail.length - 1];
  return oldest ? { x: oldest.x, y: oldest.y } : now;
}
