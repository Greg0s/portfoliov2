/**
 * Spotify (office spec §6, « Les logiciels »): Grégoire's playlists, one open, and a track of his selection paused in the player
 * (his ask of 2 December 2026). The play button plays it, silently: the progress moves on, nothing more. A click on
 * a track puts it in the player, on a playlist of the library opens it.
 */
import './spotify.css';
import { PLAYLISTS, type Playlist, type Track } from './spotify-data';
import { escape, frame } from './frame';
import type { MountApp } from './types';

const TEXT = {
  fr: {
    search: 'Que souhaitez-vous écouter ?',
    library: 'Votre bibliothèque',
    playlists: 'Playlists',
    playlist: 'Playlist',
    publicPlaylist: 'Playlist publique',
    tracks: (count: number, duration: string) => `${String(count)} titres, environ ${duration}`,
    title: 'Titre',
  },
  en: {
    search: 'What do you want to play?',
    library: 'Your Library',
    playlists: 'Playlists',
    playlist: 'Playlist',
    publicPlaylist: 'Public Playlist',
    tracks: (count: number, duration: string) => `${String(count)} songs, about ${duration}`,
    title: 'Title',
  },
};

const seconds = (duration: string): number => {
  const [minutes = 0, rest = 0] = duration.split(':').map(Number);
  return minutes * 60 + rest;
};
const clock = (total: number): string =>
  `${String(Math.floor(total / 60))}:${String(Math.floor(total % 60)).padStart(2, '0')}`;
/** The whole playlist's length, from the tracks shown and its count. */
const length = (playlist: Playlist, locale: 'fr' | 'en'): string => {
  const shown = playlist.tracks.reduce((sum, track) => sum + seconds(track.duration), 0);
  const total = (shown / Math.max(1, playlist.tracks.length)) * (playlist.count ?? playlist.tracks.length);
  const rounded = Math.round(total / 60);
  const hours = Math.floor(rounded / 60);
  const minutes = rounded % 60;
  if (hours && !minutes) return `${String(hours)} h`;
  if (locale === 'fr') return hours ? `${String(hours)} h ${String(minutes)} min` : `${String(minutes)} min`;
  return hours ? `${String(hours)} hr ${String(minutes)} min` : `${String(minutes)} min`;
};
const cover = (colors: readonly [string, string]): string =>
  `background-image: linear-gradient(135deg, ${colors[0]}, ${colors[1]})`;
/** A track's cover: a gradient of its own, drawn from its title. */
const trackCover = (track: Track): string => {
  let hash = 0;
  for (const char of track.title + track.artist) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 360;
  return cover([`hsl(${String(hash)} 62% 52%)`, `hsl(${String((hash + 70) % 360)} 55% 28%)`]);
};

export const mount: MountApp = (context) => {
  const text = TEXT[context.locale];
  const { element, body } = frame({
    name: 'spotify',
    rect: [0, 0, 1280, 752],
    theme: 'dark',
    bar: 56,
    className: 'sp',
  });
  let open = Math.max(
    0,
    PLAYLISTS.findIndex((playlist) => playlist.paused !== undefined),
  );
  let playingList = open;
  let playing = PLAYLISTS[open]?.paused ?? 0;
  let at = PLAYLISTS[open]?.at ?? 72;
  let isPlaying = false;
  let timer = 0;

  body.innerHTML = `
    <div class="sp-top">
      <span class="sp-dots">⋯</span><span class="sp-nav">‹</span><span class="sp-nav">›</span>
      <span class="sp-home">⌂</span>
      <span class="sp-search">⌕&nbsp;&nbsp;${text.search}</span>
      <span class="sp-me">G</span>
    </div>
    <div class="sp-main">
      <aside class="sp-library">
        <div class="sp-library-head">▥&nbsp;&nbsp;${text.library}<span>+</span></div>
        <div class="sp-chips"><span>${text.playlists}</span></div>
        <div data-sp-lists></div>
      </aside>
      <section class="sp-view" data-sp-view></section>
    </div>
    <div class="sp-player">
      <div class="sp-now" data-sp-now></div>
      <div class="sp-controls">
        <div class="sp-buttons"><span>⤮</span><span>⏮</span><span class="sp-play" data-sp-play></span><span>⏭</span><span>⟲</span></div>
        <div class="sp-progress"><span data-sp-at></span><span class="sp-bar"><i data-sp-bar></i></span><span data-sp-end></span></div>
      </div>
      <div class="sp-volume">▤&nbsp;&nbsp;☰&nbsp;&nbsp;🔈<span class="sp-bar small"><i style="width: 64%"></i></span></div>
    </div>`;
  const lists = body.querySelector<HTMLElement>('[data-sp-lists]');
  const view = body.querySelector<HTMLElement>('[data-sp-view]');
  const now = body.querySelector<HTMLElement>('[data-sp-now]');
  const play = body.querySelector<HTMLElement>('[data-sp-play]');
  const atNode = body.querySelector<HTMLElement>('[data-sp-at]');
  const end = body.querySelector<HTMLElement>('[data-sp-end]');
  const bar = body.querySelector<HTMLElement>('[data-sp-bar]');

  const current = () => PLAYLISTS[playingList]?.tracks[playing];

  const drawLists = (): void => {
    if (!lists) return;
    lists.innerHTML = PLAYLISTS.map(
      (playlist, index) => `
      <div class="sp-list${index === open ? ' on' : ''}"${playlist.tracks.length ? ` data-sp-list="${String(index)}"` : ''}>
        <span class="sp-cover" style="${cover(playlist.colors)}"></span>
        <span><b class="${index === playingList ? 'green' : ''}">${escape(playlist.name)}</b><small>${text.playlist} • ${escape(playlist.owner)}</small></span>
      </div>`,
    ).join('');
  };
  const drawView = (): void => {
    const playlist = PLAYLISTS[open];
    if (!view || !playlist) return;
    view.style.setProperty('--tint', playlist.colors[0]);
    view.innerHTML = `
      <div class="sp-head">
        <span class="sp-cover big" style="${cover(playlist.colors)}"></span>
        <div>
          <small>${text.publicPlaylist}</small>
          <h1>${escape(playlist.name)}</h1>
          ${playlist.description ? `<p>${escape(playlist.description)}</p>` : ''}
          <span class="sp-meta"><b>${escape(playlist.owner)}</b> • ${text.tracks(playlist.count ?? playlist.tracks.length, length(playlist, context.locale))}</span>
        </div>
      </div>
      <div class="sp-actions"><span class="sp-big-play" data-sp-big>${isPlaying && open === playingList ? '❚❚' : '▶'}</span><span>⤮</span><span>⊕</span><span>⋯</span></div>
      <div class="sp-table">
        <div class="sp-row sp-row-head"><span>#</span><span>${text.title}</span><span>◷</span></div>
        ${playlist.tracks
          .map(
            (track, index) => `
          <div class="sp-row${index === playing && open === playingList ? ' on' : ''}" data-sp-track="${String(index)}">
            <span>${index === playing && open === playingList ? (isPlaying ? '<i class="sp-eq"><b></b><b></b><b></b></i>' : '▶') : String(index + 1)}</span>
            <span class="sp-track"><span class="sp-cover small" style="${trackCover(track)}"></span><span><b>${escape(track.title)}</b><small>${escape(track.artist)}</small></span></span>
            <span>${track.duration}</span>
          </div>`,
          )
          .join('')}
      </div>`;
  };
  const drawPlayer = (): void => {
    const track = current();
    const playlist = PLAYLISTS[playingList];
    if (!track || !playlist) return;
    if (now)
      now.innerHTML = `<span class="sp-cover mid" style="${trackCover(track)}"></span><span><b>${escape(track.title)}</b><small>${escape(track.artist)}</small></span><span class="sp-liked">✓</span>`;
    if (play) play.textContent = isPlaying ? '❚❚' : '▶';
    const total = seconds(track.duration);
    if (atNode) atNode.textContent = clock(at);
    if (end) end.textContent = track.duration;
    if (bar) bar.style.width = `${((at / Math.max(1, total)) * 100).toFixed(2)}%`;
  };
  const draw = (): void => {
    drawLists();
    drawView();
    drawPlayer();
  };
  const tick = (): void => {
    const track = current();
    if (!track) return;
    at += 1;
    if (at >= seconds(track.duration)) {
      const playlist = PLAYLISTS[playingList];
      playing = playlist ? (playing + 1) % playlist.tracks.length : 0;
      at = 0;
      draw();
      return;
    }
    drawPlayer();
  };
  const setPlaying = (next: boolean): void => {
    isPlaying = next;
    window.clearInterval(timer);
    if (isPlaying) timer = window.setInterval(tick, 1000);
    draw();
  };
  draw();

  body.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const list = target?.closest<HTMLElement>('[data-sp-list]')?.dataset.spList;
    const track = target?.closest<HTMLElement>('[data-sp-track]')?.dataset.spTrack;
    if (list !== undefined) {
      open = Number(list);
      draw();
    } else if (track !== undefined) {
      playingList = open;
      playing = Number(track);
      at = 0;
      setPlaying(true);
    } else if (target?.closest('[data-sp-play]')) {
      setPlaying(!isPlaying);
    } else if (target?.closest('[data-sp-big]')) {
      if (open !== playingList) {
        playingList = open;
        playing = 0;
        at = 0;
        setPlaying(true);
      } else setPlaying(!isPlaying);
    }
  });

  return {
    element,
    dispose: () => {
      window.clearInterval(timer);
    },
  };
};
