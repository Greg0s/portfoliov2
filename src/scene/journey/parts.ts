/** The journey's elements in the home's HTML: the project cards and the small worlds it places at every frame. */

export interface CardParts {
  item: HTMLElement;
  place: HTMLElement;
  float: HTMLElement;
  /** The card's turn: the card and its shadow turn with it. */
  spin: HTMLElement;
  /** The card's soft shadow, a box the card's size under it. */
  shade: HTMLElement;
  link: HTMLAnchorElement;
  cartel: HTMLElement | null;
}

export interface WorldParts {
  place: HTMLElement;
  body: HTMLElement;
}

/** The project cards of `root`, in their order on the page; a card missing one of its parts is left out. */
export function findCards(root: ParentNode): CardParts[] {
  return [...root.querySelectorAll<HTMLElement>('[data-project]')].flatMap((item) => {
    const place = item.querySelector<HTMLElement>('.place');
    const float = item.querySelector<HTMLElement>('.float');
    const spin = item.querySelector<HTMLElement>('.spin');
    const shade = item.querySelector<HTMLElement>('.shade');
    const link = item.querySelector<HTMLAnchorElement>('a.card');
    if (!place || !float || !spin || !shade || !link) return [];
    return [{ item, place, float, spin, shade, link, cartel: item.querySelector<HTMLElement>('.cartel') }];
  });
}
