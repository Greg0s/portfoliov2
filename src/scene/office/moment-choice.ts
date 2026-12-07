/**
 * The moment the visitor chooses at the office (office spec §6): the screen's taskbar clock opens a panel with the
 * three moments, as Windows' own calendar panel does. The choice asks the journey for that moment, which fades the
 * office into it (`switchMoment` in `src/scene/journey/journey.ts`), and holds for the rest of the visit
 * (`sessionStorage`, read by `applyMoment` in `src/scene/time.ts`). No three.js here: the screen and the journey both
 * import it.
 */
import type { Moment } from '../time';

/** The key of the chosen moment in `sessionStorage`. */
export const CHOSEN_KEY = 'heure';

/** The time the screen's clock shows once the visitor chose a moment, a believable hour for each. */
export const CLOCK: Record<Moment, string> = { aube: '07:30', crepuscule: '18:45', nuit: '23:10' };

/** The moment the visitor chose during this visit, if any. */
export function chosenMoment(): Moment | null {
  let value: string | null = null;
  try {
    value = sessionStorage.getItem(CHOSEN_KEY);
  } catch {
    // Storage refused (some private modes): no choice holds.
  }
  return value === 'aube' || value === 'crepuscule' || value === 'nuit' ? value : null;
}

/** Keeps `moment` for the rest of the visit. */
export function keepMoment(moment: Moment): void {
  try {
    sessionStorage.setItem(CHOSEN_KEY, moment);
  } catch {
    // Storage refused: the choice holds for this page only.
  }
}

/** The event the screen sends the journey with the moment asked for. */
export const MOMENT_EVENT = 'office-moment';

/** Asks the journey to show `moment` at the office. */
export function askMoment(moment: Moment): void {
  window.dispatchEvent(new CustomEvent<Moment>(MOMENT_EVENT, { detail: moment }));
}

/**
 * How far the head leans toward the screen, and whether the screen is in use, as the office on screen last drew it.
 * The office made for the next moment takes them up (`carryLean`), so that both match while one fades into the other:
 * the visitor chose with the head leaned toward the screen.
 */
export const lastLean = { value: 0, using: false, carry: false };

/** The next office made starts leaning as the one on screen does. */
export function carryLean(): void {
  lastLean.carry = true;
}
