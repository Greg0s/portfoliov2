/**
 * Proposals for letting the visitor change the office's moment (`?changer=a|b|c|d`, none by default): A, the screen's
 * taskbar clock opens a flyout with the three moments; B, emptying the bin moves to the next moment; C, a click on the
 * sun or the moon; D, a line under the contact's links. Each asks the journey for the moment, which plays the change.
 */
import type { Moment } from '../time';

export type SwitchUi = 'a' | 'b' | 'c' | 'd' | '';

export const switchUi = (): SwitchUi => {
  const value = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('changer') ?? '');
  return value === 'a' || value === 'b' || value === 'c' || value === 'd' ? value : '';
};

const ORDER: readonly Moment[] = ['aube', 'crepuscule', 'nuit'];

export const nextMoment = (moment: Moment): Moment => ORDER[(ORDER.indexOf(moment) + 1) % ORDER.length] ?? 'aube';

/** The time the screen's clock shows for each moment, once the visitor chose it. */
export const CLOCK: Record<Moment, string> = { aube: '07:30', crepuscule: '18:45', nuit: '23:10' };

export const LABELS: Record<Moment, { fr: string; en: string }> = {
  aube: { fr: 'Aube', en: 'Dawn' },
  crepuscule: { fr: 'Crépuscule', en: 'Dusk' },
  nuit: { fr: 'Nuit', en: 'Night' },
};

/** Asks the journey to show `moment` at the office. */
export function askMoment(moment: Moment): void {
  window.dispatchEvent(new CustomEvent<Moment>('office-moment', { detail: moment }));
}

/**
 * How far the head leans toward the screen, and whether the screen is in use, as the office on screen last drew it.
 * An office made for another moment takes them up (`carryLean`), so that both match while one fades into the other.
 */
export const lastLean = { value: 0, using: false, carry: false };

/** The next office made starts leaning as the one on screen does. */
export function carryLean(): void {
  lastLean.carry = true;
}
