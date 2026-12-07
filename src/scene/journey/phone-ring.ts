/** The ring of projects fitted to a phone's screen, from the page's own layout. */
import type { View } from './layout';
import type { CardParts } from './parts';
import { fitRing, type RingRoom } from '../showcase/ring';

/** On a phone, the room kept between the ring and the header above it, the arrows below it, in px. */
const RING_MARGIN = 14;

/**
 * The ring of a phone fitted to its screen (`fitRing`): between the header above and the arrows below, as the CSS
 * places them, for the cartels as they lay out. Measures the page: call it while laying out, never while drawing.
 */
export function fitPhoneRing(
  view: View,
  stage: HTMLElement,
  root: ParentNode,
  cards: readonly CardParts[],
): View['ring'] {
  const top = stage.getBoundingClientRect().top;
  const header = document.querySelector('[data-site-header]')?.getBoundingClientRect();
  const arrows = root.querySelector('.showcase-arrows')?.getBoundingClientRect();
  const limits = arrows && arrows.height > 0 ? [arrows.top - top - RING_MARGIN] : [];
  // A hidden copy of each cartel, laid out at the width asked: the cartels themselves keep the styles frames set.
  const copies = cards.flatMap(({ cartel }) => {
    if (!cartel?.parentElement) return [];
    const copy = cartel.cloneNode(true) as HTMLElement;
    copy.removeAttribute('id');
    copy.setAttribute('aria-hidden', 'true');
    copy.style.cssText = 'visibility: hidden; translate: none; scale: none; transform: none;';
    cartel.parentElement.append(copy);
    return [copy];
  });
  const heights = new Map<number, number>();
  const room: RingRoom = {
    top: (header ? header.bottom - top : 0) + RING_MARGIN,
    bottoms: limits.length > 0 ? limits : [view.height - RING_MARGIN],
    cartel: (width) => {
      const key = Math.round(width);
      let height = heights.get(key);
      if (height === undefined) {
        for (const copy of copies) copy.style.setProperty('--cartel-width', `${String(key)}px`);
        height = Math.max(0, ...copies.map((copy) => copy.offsetHeight));
        heights.set(key, height);
      }
      return height;
    },
  };
  const fit = fitRing(view, room);
  for (const copy of copies) copy.remove();
  return fit ? { lift: fit.lift, scale: fit.scale } : undefined;
}
