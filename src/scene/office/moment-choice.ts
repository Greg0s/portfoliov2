/**
 * The moment the visitor chooses at the office (office spec §6): the screen's taskbar clock opens a panel with the
 * visitor's own time and the three moments, as Windows' own calendar panel does. The choice asks the journey for that moment, which fades the
 * office into it (`switchMoment` in `src/scene/journey/journey.ts`), and holds for the rest of the visit
 * (`sessionStorage`, read by `applyMoment` in `src/scene/time.ts`). No three.js here: the screen and the journey both
 * import it.
 */
import type { Moment } from '../time';

/** The key of the chosen moment in `sessionStorage`. */
const CHOSEN_KEY = 'heure';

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

/** Keeps `moment` for the rest of the visit; `data-moment-chosen` marks it in the clock's panel. */
export function keepMoment(moment: Moment): void {
  document.documentElement.dataset.momentChosen = '';
  try {
    sessionStorage.setItem(CHOSEN_KEY, moment);
  } catch {
    // Storage refused: the choice holds for this page only.
  }
}

/** Forgets the moment chosen: the scene follows the visitor's hour again (the panel's « Current time »). */
export function forgetMoment(): void {
  delete document.documentElement.dataset.momentChosen;
  try {
    sessionStorage.removeItem(CHOSEN_KEY);
  } catch {
    // Storage refused: nothing was kept.
  }
}

/** A time as the screen's clock shows it, `HH:MM`. */
export function clockText(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** The event that asks the journey for a moment at the office: the visitor's choice, or the hour that turned. */
export const MOMENT_EVENT = 'office-moment';

export interface MomentAsked {
  moment: Moment;
  /** Chosen by the visitor at the screen's clock (kept for the visit), rather than brought by the hour. */
  chosen: boolean;
  /** The time the screens' clocks run to during the time-lapse, if they do (`HH:MM`). */
  clock: string | null;
}

/**
 * Asks the journey to show `moment` at the office, fading into it. Returns whether the journey took it: with no office
 * on the page (another page, or one not made yet), the caller sets the moment itself.
 */
export function askMoment(
  moment: Moment,
  chosen = true,
  clock: string | null = chosen ? CLOCK[moment] : null,
): boolean {
  return !window.dispatchEvent(
    new CustomEvent<MomentAsked>(MOMENT_EVENT, { detail: { moment, chosen, clock }, cancelable: true }),
  );
}

/**
 * The office on screen, as the office made for another moment takes it over (`carryOver`): whether the screen is in
 * use, so that the head stays on it while one office fades into the other (the visitor chose at the screen's clock;
 * where the head is, `view.ts` keeps). Only the light changes: the new office also keeps the pictures, the
 * desk's photo and the screen's wallpaper (`view.ts`, `screen.ts`), Grégoire's ask of 7 December 2026.
 */
export const lastLean = { using: false, carry: false };

/** The next office made takes over from the one on screen: same pictures, same wallpaper, same head. */
export function carryOver(): void {
  lastLean.carry = true;
}

/** Whether the office being made takes over from the one on screen (`carryOver`). */
export function carryingOver(): boolean {
  return lastLean.carry;
}
