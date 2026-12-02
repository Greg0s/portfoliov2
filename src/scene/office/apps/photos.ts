/**
 * Photos (office spec §6, « Les logiciels »): a picture of the Explorer in large, over the whole screen, with the arrows to the others
 * of its folder, the film strip under it, and « Set as background », which puts it on the desktop.
 */
import './photos.css';
import { escape, frame } from './frame';
import type { MountApp, Photo } from './types';

const TEXT = {
  fr: { background: 'Définir comme arrière-plan', done: 'Arrière-plan défini', app: 'Photos' },
  en: { background: 'Set as background', done: 'Background set', app: 'Photos' },
};

interface Subject {
  photos: Photo[];
  index: number;
}

const isSubject = (value: unknown): value is Subject =>
  typeof value === 'object' && value !== null && 'photos' in value && 'index' in value;

export const mount: MountApp = (context, argument) => {
  const text = TEXT[context.locale];
  const { element, body } = frame({
    name: 'photos',
    rect: [0, 0, 1280, 752],
    theme: 'dark',
    bar: 44,
    className: 'ph',
  });
  body.innerHTML = `
    <div class="ph-bar">
      <span class="ph-app">${text.app}</span><span class="ph-name" data-ph-name></span>
    </div>
    <div class="ph-tools">
      <span class="ph-tool">⊕</span><span class="ph-tool">⊖</span><span class="ph-tool">⤢</span>
      <span class="ph-tool-sep"></span>
      <span class="ph-tool">✎</span><span class="ph-tool">⟲</span><span class="ph-tool">🗑</span><span class="ph-tool">♡</span>
      <span class="ph-tool-sep"></span>
      <span class="ph-set" data-ph-set>▣ ${text.background}</span>
      <span class="ph-toast" data-ph-toast>${text.done}</span>
    </div>
    <div class="ph-stage">
      <img class="ph-image" data-ph-image alt="" decoding="async" />
      <span class="ph-arrow ph-prev" data-ph-step="-1">‹</span>
      <span class="ph-arrow ph-next" data-ph-step="1">›</span>
    </div>
    <div class="ph-strip" data-ph-strip></div>`;
  const image = body.querySelector<HTMLImageElement>('[data-ph-image]');
  const name = body.querySelector<HTMLElement>('[data-ph-name]');
  const strip = body.querySelector<HTMLElement>('[data-ph-strip]');
  const toast = body.querySelector<HTMLElement>('[data-ph-toast]');
  let subject: Subject = isSubject(argument) ? argument : { photos: context.frame, index: 0 };
  let list: Photo[] = [];

  const show = (): void => {
    const photo = subject.photos[subject.index];
    if (!photo) return;
    if (image) image.src = photo.full;
    if (name) name.textContent = photo.name;
    toast?.classList.remove('on');
    if (!strip) return;
    if (list !== subject.photos) {
      list = subject.photos;
      strip.innerHTML = list
        .map(
          (item, index) =>
            `<img src="${escape(item.thumb)}" alt="" decoding="async" data-ph-index="${String(index)}" />`,
        )
        .join('');
    }
    strip.querySelectorAll<HTMLElement>('[data-ph-index]').forEach((node) => {
      node.classList.toggle('on', Number(node.dataset.phIndex) === subject.index);
    });
  };
  show();

  body.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const step = target?.closest<HTMLElement>('[data-ph-step]')?.dataset.phStep;
    const index = target?.closest<HTMLElement>('[data-ph-index]')?.dataset.phIndex;
    const count = subject.photos.length;
    if (step && count) {
      subject = { ...subject, index: (subject.index + Number(step) + count) % count };
      show();
    } else if (index !== undefined) {
      subject = { ...subject, index: Number(index) };
      show();
    } else if (target?.closest('[data-ph-set]')) {
      const photo = subject.photos[subject.index];
      if (photo) context.setWallpaper(photo.full);
      toast?.classList.add('on');
    }
  });

  return {
    element,
    focus: (next) => {
      if (!isSubject(next)) return;
      subject = next;
      show();
    },
  };
};
