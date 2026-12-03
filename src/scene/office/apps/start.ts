/**
 * The Start menu of Windows 11 (office spec §6, « Les logiciels », Grégoire's choice of 2 December 2026): the pinned apps, which open
 * from it, a few recommended files, and the power button, whose « Restart » restarts the PC on another wallpaper.
 */
import './start.css';
import { escape, frame } from './frame';
import type { AppName, MountApp } from './types';

const TEXT = {
  fr: {
    search: 'Rechercher des applications, des paramètres et des documents',
    pinned: 'Épinglé',
    all: 'Toutes ›',
    recommended: 'Recommandé',
    more: 'Plus ›',
    user: 'Grégoire Tinnes',
    power: ['Mettre en veille', 'Arrêter', 'Redémarrer'],
    apps: {
      explorer: 'Explorateur de fichiers',
      code: 'Visual Studio Code',
      mail: 'Thunderbird',
      figma: 'Figma',
      blender: 'Blender',
      spotify: 'Spotify',
      lightroom: 'Lightroom Classic',
      firefox: 'Firefox',
      notion: 'Notion',
      terminal: 'Terminal',
      discord: 'Discord',
    },
    files: [
      ['petit-prince.blend', 'Il y a 2 h'],
      ['CV_Grégoire_Tinnes.pdf', 'Hier à 18:42'],
      ['Portfolio v2.fig', 'Il y a 3 jours'],
      ['DSC_0157.jpg', 'Il y a 5 jours'],
    ],
  },
  en: {
    search: 'Search for apps, settings, and documents',
    pinned: 'Pinned',
    all: 'All ›',
    recommended: 'Recommended',
    more: 'More ›',
    user: 'Grégoire Tinnes',
    power: ['Sleep', 'Shut down', 'Restart'],
    apps: {
      explorer: 'File Explorer',
      code: 'Visual Studio Code',
      mail: 'Thunderbird',
      figma: 'Figma',
      blender: 'Blender',
      spotify: 'Spotify',
      lightroom: 'Lightroom Classic',
      firefox: 'Firefox',
      notion: 'Notion',
      terminal: 'Terminal',
      discord: 'Discord',
    },
    files: [
      ['petit-prince.blend', '2h ago'],
      ['CV_Grégoire_Tinnes.pdf', 'Yesterday at 6:42 PM'],
      ['Portfolio v2.fig', '3 days ago'],
      ['DSC_0157.jpg', '5 days ago'],
    ],
  },
};

/** The pinned apps, with their place in the icon strip. */
const PINNED: [AppName | 'firefox' | 'mail', number][] = [
  ['explorer', 1],
  ['code', 2],
  ['mail', 3],
  ['figma', 4],
  ['blender', 5],
  ['spotify', 6],
  ['lightroom', 7],
  ['firefox', 8],
  ['notion', 9],
  ['terminal', 10],
  ['discord', 11],
];

export const mount: MountApp = (context) => {
  const text = TEXT[context.locale];
  const { element, body } = frame({
    name: 'start',
    rect: [330, 54, 620, 690],
    theme: 'dark',
    className: 'st',
  });
  const fileIcon = (name: string): string =>
    name.endsWith('.pdf') ? 'PDF' : name.endsWith('.blend') ? '◉' : name.endsWith('.fig') ? '✦' : '▨';
  body.innerHTML = `
    <div class="st-search">⌕&nbsp;&nbsp;${text.search}</div>
    <div class="st-head"><b>${text.pinned}</b><span>${text.all}</span></div>
    <div class="st-grid">
      ${PINNED.map(
        ([name, index]) =>
          `<span class="st-app" data-st-app="${name}"><i style="${context.icon(index, 32)}"></i><span>${escape(text.apps[name as keyof typeof text.apps])}</span></span>`,
      ).join('')}
    </div>
    <div class="st-head"><b>${text.recommended}</b><span>${text.more}</span></div>
    <div class="st-files">
      ${text.files
        .map(
          ([name = '', when = '']) =>
            `<span class="st-file"><i>${fileIcon(name)}</i><span><b>${escape(name)}</b><small>${escape(when)}</small></span></span>`,
        )
        .join('')}
    </div>
    <div class="st-foot">
      <span class="st-user"><span class="st-avatar" style="background: center / cover url('${context.asset('images/screen/avatar.webp')}')"></span>${escape(text.user)}</span>
      <span class="st-power" data-st-power>⏻</span>
      <div class="st-menu" data-st-menu>
        ${text.power.map((label) => `<span data-st-restart>${label}</span>`).join('')}
      </div>
    </div>`;
  const menu = body.querySelector<HTMLElement>('[data-st-menu]');

  body.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const app = target?.closest<HTMLElement>('[data-st-app]')?.dataset.stApp as
      AppName | 'firefox' | 'mail' | undefined;
    if (app) {
      context.close();
      context.open(app);
    } else if (target?.closest('[data-st-power]')) {
      menu?.classList.toggle('on');
    } else if (target?.closest('[data-st-restart]')) {
      // Sleep and shut down end the same way here: the PC comes back.
      context.restart();
    } else {
      menu?.classList.remove('on');
    }
  });

  return {
    element,
    hide: () => menu?.classList.remove('on'),
  };
};
