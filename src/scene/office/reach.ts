/**
 * Proposals for the screen's right part, cut off at the usual formats (Grégoire's ask of 7 December 2026), shown
 * with `?ecran=` on computers:
 * 1. the head leans as soon as the mouse rests on the screen, no click needed, and eases more slowly;
 * 2. the head always leans just enough for the whole screen to show: the composition itself moves, no mode left;
 * 3. the scene mirrored: the screen on the left, cut on its own left, where nothing is needed;
 * 4. the screen's own layout: the moments behind the taskbar's weather on its left, the windows snapped to the part
 *    that shows;
 * 5. a wider field of view, the whole room a little smaller;
 * 6. the head follows the mouse much further, as if it moved (Grégoire's idea), and settles on the whole screen
 *    once the mouse rests on it, as 1.
 */
export type Reach = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const REACH: Reach = (() => {
  if (typeof location === 'undefined') return 0;
  const n = Number(new URLSearchParams(location.search).get('ecran'));
  return n >= 1 && n <= 6 ? (n as Reach) : 0;
})();
