/**
 * Blender (office spec §6, « Les logiciels », Grégoire's ask of 2 December 2026), open on the Little Prince's model: his own
 * screenshot of 3 December 2026 (the Layout workspace in Edit Mode, the planet, the prince, the fox, the starry sky), under
 * a title bar of ours, whose buttons are the screen's. Its interface stays in English, as he keeps it.
 */
import './blender.css';
import { frame } from './frame';
import type { MountApp } from './types';

export const mount: MountApp = (context) => {
  const { element, body } = frame({
    name: 'blender',
    // Maximized, the whole screen (Grégoire's note of 3 December 2026): his screenshot below its title bar, narrowed by
    // 133 of its 1919 px where nothing is drawn (empty strips of the viewport, the header and the menu bar) to the
    // window's proportions, rather than stretched.
    rect: [0, 0, 1280, 752],
    theme: 'dark',
    bar: 28,
    className: 'bl',
  });
  body.innerHTML = `
    <div class="bl-title"><span class="bl-logo" style="${context.icon(5, 16)}"></span>* projet.blend - Blender 5.2.2 LTS</div>
    <img class="bl-shot" src="${context.asset('images/screen/blender.webp')}" alt="" decoding="async" />`;
  return { element };
};
