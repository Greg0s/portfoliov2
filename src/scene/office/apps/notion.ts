/**
 * Notion (office spec §6, « Les logiciels »), dark: the « Accueil » page open, with only the links to its sub-pages, each with its
 * emoji (Grégoire's ask of 2 December 2026). A click on a link, or on a page of the sidebar, opens it: an empty page.
 */
import './notion.css';
import { escape, frame } from './frame';
import type { MountApp } from './types';

const TEXT = {
  fr: {
    workspace: 'Notion de Grégoire',
    search: 'Rechercher',
    home: 'Accueil',
    inbox: 'Boîte de réception',
    private: 'Privé',
    share: 'Partager',
    edited: 'Modifié à l’instant',
    empty: 'Appuyez sur « Entrée » pour continuer avec une page vide ou choisissez un modèle',
    pages: [
      ['🏠', 'Accueil'],
      ['✅', 'Todo'],
      ['💻', 'Dev'],
      ['☀️', 'Perso'],
      ['🌍', 'Voyage'],
      ['🔭', 'Découvrir'],
    ],
  },
  en: {
    workspace: 'Grégoire’s Notion',
    search: 'Search',
    home: 'Home',
    inbox: 'Inbox',
    private: 'Private',
    share: 'Share',
    edited: 'Edited just now',
    empty: 'Press Enter to continue with an empty page, or pick a template',
    pages: [
      ['🏠', 'Home'],
      ['✅', 'Todo'],
      ['💻', 'Dev'],
      ['☀️', 'Personal'],
      ['🌍', 'Travel'],
      ['🔭', 'Discover'],
    ],
  },
};

export const mount: MountApp = (context) => {
  const text = TEXT[context.locale];
  const { element, body } = frame({
    name: 'notion',
    rect: [150, 44, 960, 640],
    theme: 'dark',
    bar: 44,
    className: 'no',
  });
  const pages = text.pages;
  body.innerHTML = `
    <aside class="no-side">
      <div class="no-workspace"><span class="no-avatar" style="background: center / cover url('${context.asset('images/screen/avatar.webp')}')"></span>${escape(text.workspace)}<span class="no-chevron">⌄</span></div>
      <div class="no-side-item"><i>⌕</i>${text.search}</div>
      <div class="no-side-item"><i>⌂</i>${text.home}</div>
      <div class="no-side-item"><i>✉</i>${text.inbox}</div>
      <div class="no-side-label">${text.private}</div>
      ${pages
        .map(
          ([emoji = '', name = ''], index) =>
            `<div class="no-side-item no-page" data-no-page="${String(index)}"><i>${emoji}</i>${escape(name)}</div>`,
        )
        .join('')}
    </aside>
    <main class="no-main">
      <div class="no-top">
        <span class="no-crumbs" data-no-crumbs></span>
        <span class="no-edited">${text.edited}</span>
        <span class="no-share">${text.share}</span><span class="no-star">☆</span><span class="no-more">⋯</span>
      </div>
      <div class="no-page-body" data-no-body></div>
    </main>`;
  const crumbs = body.querySelector<HTMLElement>('[data-no-crumbs]');
  const page = body.querySelector<HTMLElement>('[data-no-body]');

  const open = (index: number): void => {
    const [emoji = '', name = ''] = pages[index] ?? [];
    body.querySelectorAll<HTMLElement>('[data-no-page]').forEach((node) => {
      node.classList.toggle('on', Number(node.dataset.noPage) === index);
    });
    const parent = index > 0 ? `<span>${pages[0]?.[0] ?? ''} ${escape(pages[0]?.[1] ?? '')}</span> / ` : '';
    if (crumbs) crumbs.innerHTML = `${parent}<span>${emoji} ${escape(name)}</span>`;
    if (!page) return;
    const links =
      index === 0
        ? pages
            .slice(1)
            .map(
              ([subEmoji = '', subName = ''], subIndex) =>
                `<div class="no-link" data-no-page="${String(subIndex + 1)}"><i>${subEmoji}</i><span>${escape(subName)}</span></div>`,
            )
            .join('')
        : `<p class="no-empty">${escape(text.empty)}</p>`;
    page.innerHTML = `<div class="no-icon">${emoji}</div><h1 class="no-title">${escape(name)}</h1>${links}`;
  };
  open(0);

  body.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const index = target?.closest<HTMLElement>('[data-no-page]')?.dataset.noPage;
    if (index !== undefined) open(Number(index));
  });

  return { element };
};
