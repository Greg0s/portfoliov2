/**
 * Lightroom Classic (office spec §6, « Les logiciels », Grégoire's choice of 2 December 2026): the Develop module on the desk frame's
 * photos. The film strip picks the photo; a click on a slider's track sets it, and the photo follows (exposure,
 * contrast, saturation...), as the real one would, more or less.
 */
import './lightroom.css';
import { escape, frame } from './frame';
import type { MountApp } from './types';

const TEXT = {
  fr: {
    modules: ['Bibliothèque', 'Développement', 'Cartes', 'Livre', 'Diaporama', 'Impression', 'Web'],
    navigator: 'Navigateur',
    presets: 'Paramètres prédéfinis',
    presetList: ['Couleur', 'Créatif', 'Noir et blanc', 'Portrait', 'Grégoire — Nuit'],
    history: 'Historique',
    basic: 'Réglages de base',
    profile: 'Profil : Adobe Couleur',
    previous: 'Précédent',
    reset: 'Réinitialiser',
    sliders: [
      'Temp.',
      'Teinte',
      'Exposition',
      'Contraste',
      'Hautes lumières',
      'Ombres',
      'Blancs',
      'Noirs',
      'Texture',
      'Clarté',
      'Correction du voile',
      'Vibrance',
      'Saturation',
    ],
  },
  en: {
    modules: ['Library', 'Develop', 'Map', 'Book', 'Slideshow', 'Print', 'Web'],
    navigator: 'Navigator',
    presets: 'Presets',
    presetList: ['Color', 'Creative', 'B&W', 'Portraits', 'Grégoire — Night'],
    history: 'History',
    basic: 'Basic',
    profile: 'Profile: Adobe Color',
    previous: 'Previous',
    reset: 'Reset',
    sliders: [
      'Temp',
      'Tint',
      'Exposure',
      'Contrast',
      'Highlights',
      'Shadows',
      'Whites',
      'Blacks',
      'Texture',
      'Clarity',
      'Dehaze',
      'Vibrance',
      'Saturation',
    ],
  },
};

/** Each slider's range and its value at the start, as Lightroom shows them. */
const RANGES: [number, number, number][] = [
  [2000, 50000, 5450],
  [-150, 150, 8],
  [-5, 5, 0.35],
  [-100, 100, 12],
  [-100, 100, -38],
  [-100, 100, 24],
  [-100, 100, 6],
  [-100, 100, -14],
  [-100, 100, 10],
  [-100, 100, 8],
  [-100, 100, 4],
  [-100, 100, 15],
  [-100, 100, 0],
];

const format = (index: number, value: number): string => {
  if (index === 0) return String(Math.round(value / 50) * 50);
  if (index === 2) return `${value >= 0 ? '+' : ''}${value.toFixed(2)}`;
  const rounded = Math.round(value);
  return `${rounded > 0 ? '+' : ''}${String(rounded)}`;
};

export const mount: MountApp = (context) => {
  const text = TEXT[context.locale];
  const { element, body } = frame({
    name: 'lightroom',
    rect: [0, 0, 1280, 752],
    theme: 'dark',
    bar: 30,
    className: 'lr',
  });
  const values = RANGES.map(([, , start]) => start);
  const photos = context.frame;
  let current = 0;
  body.innerHTML = `
    <div class="lr-menu"><span class="lr-logo" style="${context.icon(7, 16)}"></span>${context.locale === 'fr' ? 'Fichier&nbsp;&nbsp; Édition&nbsp;&nbsp; Développement&nbsp;&nbsp; Photo&nbsp;&nbsp; Paramètres&nbsp;&nbsp; Outils&nbsp;&nbsp; Affichage&nbsp;&nbsp; Fenêtre&nbsp;&nbsp; Aide' : 'File&nbsp;&nbsp; Edit&nbsp;&nbsp; Develop&nbsp;&nbsp; Photo&nbsp;&nbsp; Settings&nbsp;&nbsp; Tools&nbsp;&nbsp; View&nbsp;&nbsp; Window&nbsp;&nbsp; Help'}</div>
    <div class="lr-top">
      <span class="lr-plate">Lightroom Classic</span>
      <span class="lr-modules">${text.modules.map((name, index) => `<span class="${index === 1 ? 'on' : ''}">${name}</span>`).join('<i>|</i>')}</span>
    </div>
    <div class="lr-main">
      <aside class="lr-left">
        <div class="lr-panel-title">▾ ${text.navigator}</div>
        <div class="lr-navigator"><img data-lr-small alt="" decoding="async" /></div>
        <div class="lr-panel-title">▾ ${text.presets}</div>
        ${text.presetList.map((name) => `<div class="lr-preset">▸ ${escape(name)}</div>`).join('')}
        <div class="lr-panel-title">▸ ${text.history}</div>
      </aside>
      <div class="lr-center"><img data-lr-photo alt="" decoding="async" /></div>
      <aside class="lr-right">
        <div class="lr-histogram">
          <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 40 C10 38 14 20 22 24 S34 10 42 18 52 30 60 22 74 6 82 16 92 34 100 38 V40Z" fill="rgb(120 150 255 / 55%)"/>
            <path d="M0 40 C8 36 16 26 26 28 S40 16 50 22 62 32 70 26 84 12 100 40 V40Z" fill="rgb(255 120 120 / 45%)"/>
            <path d="M0 40 C12 39 18 30 28 30 S44 24 54 26 66 34 76 30 88 22 100 40 V40Z" fill="rgb(140 255 140 / 40%)"/>
          </svg>
        </div>
        <div class="lr-panel-title right">${text.basic} ▾</div>
        <div class="lr-profile">${text.profile}</div>
        <div data-lr-sliders></div>
      </aside>
    </div>
    <div class="lr-buttons"><span>${text.previous}</span><span>${text.reset}</span></div>
    <div class="lr-strip" data-lr-strip>
      ${photos.map((photo, index) => `<img src="${escape(photo.thumb)}" alt="" decoding="async" data-lr-index="${String(index)}" />`).join('')}
    </div>`;
  const photo = body.querySelector<HTMLImageElement>('[data-lr-photo]');
  const small = body.querySelector<HTMLImageElement>('[data-lr-small]');
  const sliders = body.querySelector<HTMLElement>('[data-lr-sliders]');

  const drawSliders = (): void => {
    if (!sliders) return;
    sliders.innerHTML = text.sliders
      .map((label, index) => {
        const [min = 0, max = 1] = RANGES[index] ?? [];
        const at = ((values[index] ?? 0) - min) / (max - min);
        return `<div class="lr-slider${index === 0 || index === 1 ? ` lr-${index === 0 ? 'temp' : 'tint'}` : ''}">
          <span class="lr-label">${escape(label)}</span>
          <span class="lr-track" data-lr-slider="${String(index)}"><i style="left:${(at * 100).toFixed(1)}%"></i></span>
          <span class="lr-value">${format(index, values[index] ?? 0)}</span>
        </div>${index === 1 || index === 7 || index === 10 ? '<div class="lr-gap"></div>' : ''}`;
      })
      .join('');
  };
  const develop = (): void => {
    if (!photo) return;
    const [, , exposure = 0, contrast = 0, , , , , , , dehaze = 0, vibrance = 0, saturation = 0] = values;
    const temp = ((values[0] ?? 5450) - 5450) / 5450;
    photo.style.filter = [
      `brightness(${(1 + exposure * 0.18).toFixed(3)})`,
      `contrast(${(1 + contrast / 250 + dehaze / 400).toFixed(3)})`,
      `saturate(${(1 + saturation / 100 + vibrance / 300).toFixed(3)})`,
      `sepia(${Math.max(0, temp * 0.35).toFixed(3)})`,
      `hue-rotate(${(Math.min(0, temp) * 20).toFixed(1)}deg)`,
    ].join(' ');
  };
  const show = (index: number): void => {
    const item = photos[index];
    if (!item) return;
    current = index;
    if (photo) photo.src = item.full;
    if (small) small.src = item.thumb;
    body.querySelectorAll<HTMLElement>('[data-lr-index]').forEach((node) => {
      node.classList.toggle('on', Number(node.dataset.lrIndex) === current);
    });
  };
  drawSliders();
  develop();
  show(0);

  body.addEventListener('pointerdown', (event) => {
    const track = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-lr-slider]') : null;
    if (!track) return;
    const index = Number(track.dataset.lrSlider);
    const [min = 0, max = 1] = RANGES[index] ?? [];
    const at = Math.min(1, Math.max(0, event.offsetX / Math.max(1, track.clientWidth)));
    values[index] = min + at * (max - min);
    drawSliders();
    develop();
  });
  body.addEventListener('click', (event) => {
    const index = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-lr-index]') : null;
    if (index) show(Number(index.dataset.lrIndex));
    else if (event.target instanceof Element && event.target.closest('.lr-buttons span:last-child')) {
      values.forEach((_, slider) => {
        values[slider] = slider === 0 ? 5450 : 0;
      });
      drawSliders();
      develop();
    }
  });

  return { element };
};
