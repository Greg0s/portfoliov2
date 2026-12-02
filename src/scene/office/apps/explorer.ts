/**
 * The File Explorer (office spec §6, « Les logiciels »), on Windows 11 in dark mode: the Pictures folder with two folders, the
 * wallpapers and the desk frame's photos (Grégoire's ask of 2 December 2026). A click opens a folder, then a picture
 * in Photos, in large. The thumbnails load only once their folder is open.
 */
import './explorer.css';
import { escape, frame } from './frame';
import type { MountApp, Photo } from './types';

const TEXT = {
  fr: {
    title: 'Images',
    pc: 'Ce PC',
    pictures: 'Images',
    wallpapers: 'Fonds d’écran',
    frame: 'Cadre',
    items: (count: number) => `${String(count)} élément${count > 1 ? 's' : ''}`,
    search: (where: string) => `Rechercher dans : ${where}`,
    new: 'Nouveau',
    sort: 'Trier',
    view: 'Afficher',
    side: ['Accueil', 'Galerie', 'OneDrive'],
    places: ['Bureau', 'Téléchargements', 'Documents', 'Images', 'Musique', 'Vidéos'],
    bottom: ['Ce PC', 'Réseau'],
  },
  en: {
    title: 'Pictures',
    pc: 'This PC',
    pictures: 'Pictures',
    wallpapers: 'Wallpapers',
    frame: 'Frame',
    items: (count: number) => `${String(count)} item${count > 1 ? 's' : ''}`,
    search: (where: string) => `Search ${where}`,
    new: 'New',
    sort: 'Sort',
    view: 'View',
    side: ['Home', 'Gallery', 'OneDrive'],
    places: ['Desktop', 'Downloads', 'Documents', 'Pictures', 'Music', 'Videos'],
    bottom: ['This PC', 'Network'],
  },
};

const FOLDER = `<svg viewBox="0 0 64 52" class="ex-folder-svg" aria-hidden="true">
  <path d="M2 8a4 4 0 0 1 4-4h17l6 6h29a4 4 0 0 1 4 4v32a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z" fill="#e8a427"/>
  <path d="M2 16a4 4 0 0 1 4-4h52a4 4 0 0 1 4 4v30a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z" fill="#ffc83d"/>
</svg>`;

const SIDE_ICONS = ['⌂', '▣', '☁', '▭', '↓', '▤', '▨', '♪', '▶'];

export const mount: MountApp = (context) => {
  const text = TEXT[context.locale];
  const { element, body } = frame({
    name: 'explorer',
    rect: [130, 64, 940, 600],
    theme: 'dark',
    bar: 40,
    className: 'ex',
  });
  const folders: { key: 'wallpapers' | 'frame'; name: string; photos: Photo[] }[] = [
    { key: 'wallpapers', name: text.wallpapers, photos: context.wallpapers },
    { key: 'frame', name: text.frame, photos: context.frame },
  ];
  const sideItem = (label: string, index: number, active = false): string =>
    `<span class="ex-side-item${active ? ' active' : ''}"><i>${SIDE_ICONS[index] ?? '▭'}</i>${escape(label)}</span>`;

  body.innerHTML = `
    <div class="ex-tabs">
      <span class="ex-tab"><span class="ex-tab-icon">${FOLDER}</span><span data-ex-tab></span><span class="ex-x">×</span></span>
      <span class="ex-plus">+</span>
    </div>
    <div class="ex-nav">
      <span class="ex-arrow" data-ex-back>←</span><span class="ex-arrow dim">→</span><span class="ex-arrow" data-ex-up>↑</span><span class="ex-arrow">⟳</span>
      <span class="ex-address" data-ex-address></span>
      <span class="ex-search" data-ex-search></span>
    </div>
    <div class="ex-commands">
      <span class="ex-new">⊕ ${text.new} ⌄</span><span class="ex-sep"></span>
      <span class="ex-cmd">✂</span><span class="ex-cmd">⧉</span><span class="ex-cmd">▢</span><span class="ex-cmd">⇪</span><span class="ex-cmd">🗑</span><span class="ex-sep"></span>
      <span class="ex-new">⇅ ${text.sort} ⌄</span><span class="ex-new">☰ ${text.view} ⌄</span><span class="ex-new">⋯</span>
    </div>
    <div class="ex-main">
      <nav class="ex-side">
        ${text.side.map((label, index) => sideItem(label, index, false)).join('')}
        <span class="ex-rule"></span>
        ${text.places.map((label, index) => sideItem(label, index + 3, index === 3)).join('')}
        <span class="ex-rule"></span>
        ${text.bottom.map((label, index) => sideItem(label, index === 0 ? 3 : 1)).join('')}
      </nav>
      <div class="ex-content" data-ex-content></div>
    </div>
    <div class="ex-status" data-ex-status></div>`;

  const content = body.querySelector<HTMLElement>('[data-ex-content]');
  const address = body.querySelector<HTMLElement>('[data-ex-address]');
  const search = body.querySelector<HTMLElement>('[data-ex-search]');
  const status = body.querySelector<HTMLElement>('[data-ex-status]');
  const tab = body.querySelector<HTMLElement>('[data-ex-tab]');
  let at: (typeof folders)[number] | null = null;

  const show = (folder: (typeof folders)[number] | null): void => {
    at = folder;
    const path = [text.pc, text.pictures, ...(folder ? [folder.name] : [])];
    if (address) address.innerHTML = path.map((part) => `<span>›</span>${escape(part)}`).join(' ');
    if (search) search.textContent = `⌕  ${text.search(folder?.name ?? text.pictures)}`;
    if (tab) tab.textContent = folder?.name ?? text.title;
    if (!content) return;
    if (!folder) {
      content.className = 'ex-content ex-folders';
      content.innerHTML = folders
        .map(
          (item) => `
          <span class="ex-item ex-folder" data-ex-folder="${item.key}">
            <span class="ex-folder-icon">${FOLDER}
              <img src="${escape(item.photos[0]?.thumb ?? '')}" alt="" decoding="async" />
              <span class="ex-folder-front"></span>
            </span>
            <span class="ex-name">${escape(item.name)}</span>
          </span>`,
        )
        .join('');
      if (status) status.textContent = text.items(folders.length);
      return;
    }
    content.className = 'ex-content ex-photos';
    content.innerHTML = folder.photos
      .map(
        (photo, index) => `
        <span class="ex-item ex-photo" data-ex-photo="${String(index)}">
          <span class="ex-thumb"><img src="${escape(photo.thumb)}" alt="" decoding="async" /></span>
          <span class="ex-name">${escape(photo.name)}</span>
        </span>`,
      )
      .join('');
    if (status) status.textContent = text.items(folder.photos.length);
  };
  show(null);

  body.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const folderKey = target?.closest<HTMLElement>('[data-ex-folder]')?.dataset.exFolder;
    const photo = target?.closest<HTMLElement>('[data-ex-photo]')?.dataset.exPhoto;
    if (folderKey) show(folders.find((item) => item.key === folderKey) ?? null);
    else if (photo !== undefined && at) context.open('photos', { photos: at.photos, index: Number(photo) });
    else if (target?.closest('[data-ex-back], [data-ex-up]')) show(null);
  });

  return { element };
};
