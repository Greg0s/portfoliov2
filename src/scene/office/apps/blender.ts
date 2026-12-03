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
    // The screenshot's own proportions, 1919 × 1010 below its title bar, at the screen's full width.
    rect: [0, 0, 1280, 702],
    theme: 'dark',
    bar: 28,
    className: 'bl',
  });
  body.innerHTML = `
    <div class="bl-title"><span class="bl-logo" style="${context.icon(5, 16)}"></span>* projet.blend - Blender 5.2.2 LTS</div>
    <img class="bl-shot" src="${context.asset('images/screen/blender.webp')}" alt="" decoding="async" />`;
  return { element };
};
