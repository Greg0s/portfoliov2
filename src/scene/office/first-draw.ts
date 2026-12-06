/**
 * The office's first draw, made ahead on phones (main spec §6.5). A phone never empties the Recycle Bin, and its
 * framing shows the desk's frame alone (`wall.ts`, `layers.ts`): until the office is laid again (back from a case
 * study), it shows one picture and one wallpaper. The loading-ahead queue (`src/scene/ahead.ts`) draws them first and
 * fetches only those, rather than every picture the office could draw; the office's first view then shows that draw,
 * and the views after it draw again, as before. Nothing here imports the office's code, so the journey's chunk stays
 * as light as it was.
 */
import { draw } from '../../lib/wall';

/** A draw made ahead: each frame's picture, as its index in the frame's pool, and the wallpaper's index. */
export interface FirstDraw {
  pictures: ReadonlyMap<string, number>;
  wallpaper: number;
}

let pictures: ReadonlyMap<string, number> | null = null;
let wallpaper: number | null = null;

/** Draws one picture per frame out of `pools` and one of `wallpapers` wallpapers, for the office's first view. */
export function drawFirst(
  pools: Readonly<Record<string, readonly unknown[]>>,
  wallpapers: number,
  random: () => number = Math.random,
): FirstDraw {
  const indexed = new Map(Object.entries(pools).map(([frame, pool]) => [frame, pool.map((_, index) => index)]));
  const drawn = { pictures: draw(indexed, new Map(), random), wallpaper: Math.floor(random() * wallpapers) };
  pictures = drawn.pictures;
  wallpaper = drawn.wallpaper;
  return drawn;
}

/** The pictures drawn ahead, once: the views after the first draw their own. */
export function takeFirstPictures(): ReadonlyMap<string, number> | null {
  const taken = pictures;
  pictures = null;
  return taken;
}

/** The wallpaper drawn ahead, as its index, once. */
export function takeFirstWallpaper(): number | null {
  const taken = wallpaper;
  wallpaper = null;
  return taken;
}
