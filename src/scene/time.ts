/**
 * The visitor's moment (main spec §5.3), in the visitor's local time: the night from 8 pm to 6 am, dawn until noon,
 * dusk from noon. The `?heure=aube|crepuscule|nuit` URL parameter forces one, for tests and screenshots.
 */

export const moments = ['aube', 'crepuscule', 'nuit'] as const;
export type Moment = (typeof moments)[number];

/** The hours the moment changes at, in the day's order. */
const CHANGES = [6, 12, 20] as const;

/** The moment at a given local time. */
export function momentAt(date: Date): Moment {
  const hour = date.getHours();
  return hour < 6 || hour >= 20 ? 'nuit' : hour < 12 ? 'aube' : 'crepuscule';
}

/** A moment read from text (the root element's `data-moment`); dusk for anything else. */
export function asMoment(value: string | undefined): Moment {
  return moments.find((moment) => moment === value) ?? 'crepuscule';
}

/** The moment forced by the URL, if any. */
export function momentFromSearch(search: string): Moment | undefined {
  const value = new URLSearchParams(search).get('heure');
  return moments.find((moment) => moment === value);
}

/** The moment a page shows: the URL's, or else the clock's. */
export function currentMoment(date: Date, search: string): Moment {
  return momentFromSearch(search) ?? momentAt(date);
}

/** Milliseconds until the moment changes next (6 am, noon or 8 pm). */
export function msUntilNextChange(date: Date): number {
  const next = new Date(date);
  const hour = CHANGES.find((h) => date.getHours() < h);
  if (hour === undefined) next.setDate(next.getDate() + 1);
  next.setHours(hour ?? CHANGES[0], 0, 0, 0);
  return next.getTime() - date.getTime();
}

/** Whether the visitor chose a moment at the office during this visit (`src/scene/office/moment-choice.ts`). */
function chosenInVisit(): boolean {
  try {
    return sessionStorage.getItem('heure') !== null;
  } catch {
    return false;
  }
}

/**
 * Calls `listener` with the new moment each time it changes during the visit. Returns a function that stops
 * listening. A moment forced by the URL never changes, nor one the visitor chose.
 */
export function onMomentChange(listener: (moment: Moment) => void, search = location.search): () => void {
  if (momentFromSearch(search)) return () => undefined;
  let timer: ReturnType<typeof setTimeout>;
  const schedule = (): void => {
    // A few seconds past the hour, so that a slightly early timer does not miss the change.
    timer = setTimeout(
      () => {
        // A moment the visitor chose at the office holds for the visit.
        if (!chosenInVisit()) listener(momentAt(new Date()));
        schedule();
      },
      msUntilNextChange(new Date()) + 1000,
    );
  };
  schedule();
  return () => {
    clearTimeout(timer);
  };
}

/**
 * Sets `data-moment` on the root element. Self-contained: Base.astro inlines its source in the page head so that the
 * tint is right on the first paint, before any module loads.
 */
export function applyMoment(): void {
  // The URL's moment, else the one the visitor chose at the office for this visit (`src/scene/office/moment-choice.ts`).
  let chosen: string | null = null;
  try {
    chosen = sessionStorage.getItem('heure');
  } catch {
    // Storage refused: the hour decides.
  }
  const forced = new URLSearchParams(location.search).get('heure') ?? chosen;
  const hour = new Date().getHours();
  const moment =
    forced === 'aube' || forced === 'crepuscule' || forced === 'nuit'
      ? forced
      : hour < 6 || hour >= 20
        ? 'nuit'
        : hour < 12
          ? 'aube'
          : 'crepuscule';
  document.documentElement.dataset.moment = moment;
  // The clock's panel marks the moment chosen, or else the visitor's own time.
  if (chosen === 'aube' || chosen === 'crepuscule' || chosen === 'nuit')
    document.documentElement.dataset.momentChosen = '';
}
