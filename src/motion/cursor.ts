/**
 * The click hint (journey spec §5): on desktop, over the sharp card, the mouse becomes a light 96 px disc where "See
 * the project" is written; it grows in over 300 ms. Over a card beside it, the same disc says "Next project" or
 * "Previous project", the way a click turns the ring (30 November 2026). On touch screens the card shows a pill
 * instead (CSS).
 */

/** What the disc says: open the card in front, or bring the next or the previous one in front. */
export type DiscLabel = 'see' | 'next' | 'previous';

export interface DiscCursor {
  update(x: number, y: number, shown: DiscLabel | null): void;
}

export function discCursor(element: HTMLElement): DiscCursor {
  let wasShown: DiscLabel | null = null;
  return {
    update(x, y, shown) {
      if (shown) element.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      if (shown === wasShown) return;
      element.classList.toggle('on', shown !== null);
      // The disc stands for the mouse: the arrow hides under it, over any card (`ProjectCard.astro`).
      document.documentElement.toggleAttribute('data-disc', shown !== null);
      // Hidden, the disc keeps its words while it fades out.
      if (shown) element.dataset.label = shown;
      wasShown = shown;
    },
  };
}
