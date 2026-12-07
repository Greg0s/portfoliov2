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

/** The event that asks the journey for a moment at the office: the visitor's choice, or the hour that turned. */
export const MOMENT_EVENT = 'office-moment';

export interface MomentAsked {
  moment: Moment;
  /** Chosen by the visitor at the screen's clock (kept for the visit), rather than brought by the hour. */
  chosen: boolean;
}

/**
 * Asks the journey to show `moment` at the office, fading into it. Returns whether the journey took it: with no office
 * on the page (another page, or one not made yet), the caller sets the moment itself.
 */
export function askMoment(moment: Moment, chosen = true): boolean {
  return !window.dispatchEvent(
    new CustomEvent<MomentAsked>(MOMENT_EVENT, { detail: { moment, chosen }, cancelable: true }),
  );
}

/**
 * The office on screen, as the office made for another moment takes it over (`carryOver`): how far the head leans
 * toward the screen and whether the screen is in use, so that both match while one fades into the other (the visitor
 * chose with the head leaned toward the screen). Only the light changes: the new office also keeps the pictures, the
 * desk's photo and the screen's wallpaper (`view.ts`, `screen.ts`), Grégoire's ask of 7 December 2026.
 */
export const lastLean = { value: 0, using: false, carry: false };

/** The next office made takes over from the one on screen: same pictures, same wallpaper, same lean. */
export function carryOver(): void {
  lastLean.carry = true;
}

/** Whether the office being made takes over from the one on screen (`carryOver`). */
export function carryingOver(): boolean {
  return lastLean.carry;
}
