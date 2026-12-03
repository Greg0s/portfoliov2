/**
 * Figma (office spec §6, « Les logiciels », Grégoire's ask of 2 December 2026): its home, with the recent files of three personal
 * projects in small (the portfolio, What we play? and Lyrix), their frames made up from the projects' own pictures. A
 * click on a file opens it on the canvas; the home button goes back.
 */
import './figma.css';
import { escape, frame } from './frame';
import type { MountApp } from './types';

const TEXT = {
  fr: {
    search: 'Rechercher',
    recents: 'Récents',
    community: 'Communauté',
    drafts: 'Brouillons',
    all: 'Tous les projets',
    team: 'Équipe de Grégoire',
    personal: 'Projets perso',
    create: '+ Créer',
    chips: ['Fichiers récemment consultés', 'Partagés', 'Projets partagés'],
    edited: ['Modifié il y a 2 heures', 'Modifié il y a 3 jours', 'Modifié il y a 2 semaines'],
    layers: 'Calques',
    pages: 'Pages',
    design: 'Design',
    prototype: 'Prototype',
  },
  en: {
    search: 'Search',
    recents: 'Recents',
    community: 'Community',
    drafts: 'Drafts',
    all: 'All projects',
    team: 'Grégoire’s team',
    personal: 'Personal projects',
    create: '+ Create',
    chips: ['Recently viewed', 'Shared files', 'Shared projects'],
    edited: ['Edited 2 hours ago', 'Edited 3 days ago', 'Edited 2 weeks ago'],
    layers: 'Layers',
    pages: 'Pages',
    design: 'Design',
    prototype: 'Prototype',
  },
};

const FILES = [
  { name: 'Portfolio v2', image: 'images/screen/figma-portfolio.webp' },
  { name: 'What we play?', image: 'images/screen/figma-what-we-play.webp' },
  { name: 'Lyrix', image: 'images/screen/figma-lyrix.webp' },
];

export const mount: MountApp = (context) => {
  const text = TEXT[context.locale];
  const { element, body } = frame({
    name: 'figma',
    rect: [0, 0, 1280, 752],
    theme: 'dark',
    bar: 40,
    className: 'fg',
  });

  const home = (): void => {
    element.classList.remove('fg-editing');
    body.innerHTML = `
      <div class="fg-tabs"><span class="fg-logo" style="${context.icon(4, 18)}"></span><span class="fg-tab on">⌂</span></div>
      <div class="fg-home">
        <aside class="fg-side">
          <div class="fg-account"><span class="fg-avatar" style="background: center / cover url('${context.asset('images/screen/avatar.webp')}')"></span>Grégoire Tinnes<span>⌄</span></div>
          <div class="fg-search">⌕&nbsp;&nbsp;${text.search}</div>
          <div class="fg-item on">◷&nbsp;&nbsp;${text.recents}</div>
          <div class="fg-item">◎&nbsp;&nbsp;${text.community}</div>
          <div class="fg-label">${text.team}</div>
          <div class="fg-item">▢&nbsp;&nbsp;${text.drafts}</div>
          <div class="fg-item">▦&nbsp;&nbsp;${text.all}</div>
          <div class="fg-item">★&nbsp;&nbsp;${text.personal}</div>
        </aside>
        <main class="fg-main">
          <div class="fg-head"><h1>${text.recents}</h1><span class="fg-create">${text.create}</span></div>
          <div class="fg-chips">${text.chips.map((chip, index) => `<span class="${index === 0 ? 'on' : ''}">${chip}</span>`).join('')}</div>
          <div class="fg-grid">
            ${FILES.map(
              (file, index) => `
              <div class="fg-card" data-fg-file="${String(index)}">
                <div class="fg-thumb"><img src="${context.asset(file.image)}" alt="" decoding="async" /></div>
                <div class="fg-card-text"><span class="fg-file-icon">✦</span><span><b>${escape(file.name)}</b><small>${text.edited[index] ?? ''}</small></span></div>
              </div>`,
            ).join('')}
          </div>
        </main>
      </div>`;
  };

  const editor = (index: number): void => {
    const file = FILES[index];
    if (!file) return;
    element.classList.add('fg-editing');
    body.innerHTML = `
      <div class="fg-tabs dark"><span class="fg-logo" style="${context.icon(4, 18)}"></span><span class="fg-tab" data-fg-home>⌂</span><span class="fg-tab on">${escape(file.name)}<i>×</i></span></div>
      <div class="fg-editor">
        <aside class="fg-layers">
          <div class="fg-file-name">${escape(file.name)}<small>${text.drafts}</small></div>
          <div class="fg-panel-title">${text.pages}</div>
          <div class="fg-layer on">✓ Design</div>
          <div class="fg-layer">&nbsp;&nbsp; Archive</div>
          <div class="fg-panel-title">${text.layers}</div>
          <div class="fg-layer">#&nbsp; Desktop — 1440</div>
          <div class="fg-layer">#&nbsp; Mobile</div>
          <div class="fg-layer indent">▭&nbsp; Header</div>
          <div class="fg-layer indent">▭&nbsp; Hero</div>
          <div class="fg-layer indent">T&nbsp; Title</div>
        </aside>
        <div class="fg-canvas"><img src="${context.asset(file.image)}" alt="" decoding="async" /></div>
        <aside class="fg-props">
          <div class="fg-props-tabs"><span class="on">${text.design}</span><span>${text.prototype}</span><b>100%</b></div>
          <div class="fg-prop"><span>Page</span><i class="fg-swatch"></i>E5E5E5</div>
          <div class="fg-prop"><span>Export</span>+</div>
        </aside>
        <div class="fg-toolbar"><span class="on">➤</span><span>#</span><span>▭</span><span>✎</span><span>T</span><span>💬</span></div>
      </div>`;
  };
  home();

  body.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const file = target?.closest<HTMLElement>('[data-fg-file]')?.dataset.fgFile;
    if (file !== undefined) editor(Number(file));
    else if (target?.closest('[data-fg-home]')) home();
  });

  return { element };
};
