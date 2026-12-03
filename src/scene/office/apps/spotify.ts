/**
 * Spotify (office spec §6, « Les logiciels »): Grégoire's playlists, one open, and a track of his selection paused in the player
 * (his ask of 2 December 2026), laid out as his own Spotify on his screenshot of 3 December: the library on the left, the
 * playlist with its album and date columns, the track playing on the right. The play button plays it, silently: the progress moves on, nothing more. A click on
 * a track puts it in the player, on a playlist of the library opens it.
 */
import './spotify.css';
import { PLAYLISTS, type Playlist, type Track } from './spotify-data';
import { escape, frame } from './frame';
import type { MountApp } from './types';

const TEXT = {
  fr: {
    search: 'Que souhaitez-vous écouter ou regarder ?',
    library: 'Bibliothèque',
    chips: ['Playlists', 'Podcasts', 'Albums'],
    recent: 'Récents',
    playlist: 'Playlist',
    publicPlaylist: 'Playlist publique',
    tracks: (count: number, duration: string) => `${String(count)} titres, ${duration}`,
    title: 'Titre',
    album: 'Album',
    added: 'Date d’ajout',
    sort: 'Tri personnalisé',
    add: 'Ajouter',
    mix: 'Mixer',
    details: 'Nom et informations',
    video: 'Passer à la vidéo',
    artist: 'À propos de l’artiste',
    listeners: 'auditeurs mensuels',
    follow: 'S’abonner',
    months: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
  },
  en: {
    search: 'What do you want to play?',
    library: 'Your Library',
    chips: ['Playlists', 'Podcasts', 'Albums'],
    recent: 'Recents',
    playlist: 'Playlist',
    publicPlaylist: 'Public Playlist',
    tracks: (count: number, duration: string) => `${String(count)} songs, ${duration}`,
    title: 'Title',
    album: 'Album',
    added: 'Date added',
    sort: 'Custom order',
    add: 'Add',
    mix: 'Mix',
    details: 'Edit details',
    video: 'Switch to video',
    artist: 'About the artist',
    listeners: 'monthly listeners',
    follow: 'Follow',
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  },
};

const seconds = (duration: string): number => {
  const [minutes = 0, rest = 0] = duration.split(':').map(Number);
  return minutes * 60 + rest;
};
const clock = (total: number): string =>
  `${String(Math.floor(total / 60))}:${String(Math.floor(total % 60)).padStart(2, '0')}`;
/** The whole playlist's length: Spotify's own when we have it, otherwise from the tracks shown and its count. */
const length = (playlist: Playlist, locale: 'fr' | 'en'): string => {
  let [hours, minutes] = playlist.length ?? [0, 0];
  if (!playlist.length) {
    const shown = playlist.tracks.reduce((sum, track) => sum + seconds(track.duration), 0);
    const total = (shown / Math.max(1, playlist.tracks.length)) * (playlist.count ?? playlist.tracks.length);
    const rounded = Math.round(total / 60);
    hours = Math.floor(rounded / 60);
    minutes = rounded % 60;
  }
  if (hours && !minutes) return `${String(hours)} h`;
  if (locale === 'fr') return hours ? `${String(hours)} h ${String(minutes)} min` : `${String(minutes)} min`;
  return hours ? `${String(hours)} hr ${String(minutes)} min` : `${String(minutes)} min`;
};
const gradient = (colors: readonly [string, string]): string =>
  `background-image: linear-gradient(135deg, ${colors[0]}, ${colors[1]})`;
/** A track's cover: a gradient of its own, drawn from its title. */
const trackCover = (track: Track): string => {
  let hash = 0;
  for (const char of track.title + track.artist) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 360;
  return gradient([`hsl(${String(hash)} 62% 52%)`, `hsl(${String((hash + 70) % 360)} 55% 28%)`]);
};
/** A day as Spotify writes it: « 20 juin 2023 », « Jun 20, 2023 ». */
const day = (iso: string, locale: 'fr' | 'en'): string => {
  const [year = '', month = 1, date = 1] = iso.split('-').map((part, index) => (index ? Number(part) : part));
  const name = TEXT[locale].months[Number(month) - 1] ?? '';
  return locale === 'fr' ? `${String(date)} ${name} ${String(year)}` : `${name} ${String(date)}, ${String(year)}`;
};
const PIN =
  '<svg class="sp-pin" viewBox="0 0 16 16" aria-hidden="true"><path d="M8.8 1.1 14.9 7.2l-1.4.4-2.6 2.6.1 3-1.4 1.4-2.8-2.8L3.3 15.2l-.5-.5 3.4-3.5-2.8-2.8L4.8 7l3 .1 2.6-2.6z"/></svg>';
/** Spotify's icons, drawn as its app draws them, in 24 × 24. */
const icon = (path: string, className = ''): string =>
  `<svg class="sp-icon ${className}" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const ICONS = {
  home: 'M12.5 3.2a1 1 0 0 0-1 0L4 7.6V20h5v-6h6v6h5V7.6z',
  search:
    'M10.5 3a7.5 7.5 0 0 1 5.9 12.1l4.8 4.8-1.4 1.4-4.8-4.8A7.5 7.5 0 1 1 10.5 3zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z',
  browse: 'M4 4h16v3H4zM3 9h18v11H3zm2 2v7h14v-7z',
  bell: 'M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6zm-2 15a2 2 0 0 0 4 0z',
  friends:
    'M9 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm8 1a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM2 20c0-3.3 3-6 7-6s7 2.7 7 6zm15-6c2.8 0 5 2 5 5h-4.5c0-1.9-.7-3.6-1.9-4.8z',
  shuffle:
    'M17 4l4 3-4 3V8h-2.2l-6 8H4v-2h3.8l6-8H17zm0 10l4 3-4 3v-2h-3.2l-2.1-2.8 1.2-1.6 1.9 2.4H17zM4 6h4.8l2.2 2.9-1.2 1.6L7.8 8H4z',
  download:
    'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm-1 3h2v6.2l2.3-2.3 1.4 1.4L12 17l-4.7-4.7 1.4-1.4 2.3 2.3z',
  invite:
    'M10 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM3 20c0-3.6 3-6 7-6 1.4 0 2.7.3 3.8.8L13 16.7c-.9-.4-1.9-.7-3-.7-2.8 0-4.6 1.4-4.9 4zm15-7h2v3h3v2h-3v3h-2v-3h-3v-2h3z',
  previous: 'M5 4h2v16H5zm3 8 11-8v16z',
  next: 'M17 4h2v16h-2zm-1 8L5 20V4z',
  repeat: 'M6 6h11V3l4 4-4 4V8H6v5H4V8a2 2 0 0 1 2-2zm12 5h2v5a2 2 0 0 1-2 2H7v3l-4-4 4-4v3h11z',
  volume: 'M3 9h4l5-4v14l-5-4H3zm13-1.5a6 6 0 0 1 0 9l-1.4-1.4a4 4 0 0 0 0-6.2z',
  queue: 'M4 5h16v2H4zm0 6h16v2H4zm0 6h10v2H4z',
  lyrics: 'M12 3a4 4 0 0 1 4 4v1l5 9-1.7 1-4.4-8A4 4 0 0 1 8 7a4 4 0 0 1 4-4zM4 19h8v2H4z',
  device: 'M3 4h12v12H3zm2 2v8h8V6zm12-2h4v16h-4z',
  mini: 'M3 4h18v16H3zm2 2v12h14V6zm6 6h7v5h-7z',
  full: 'M3 3h7v2H5v5H3zm11 0h7v7h-2V5h-5zM3 14h2v5h5v2H3zm16 0h2v7h-7v-2h5z',
  sort: 'M3 5h14v2H3zm0 6h14v2H3zm0 6h14v2H3zm16-12h2v2h-2zm0 6h2v2h-2zm0 6h2v2h-2z',
  clock: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm-1 3h2v5.4l3.5 2-1 1.8L11 13.6z',
  plus: 'M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z',
  expand: 'M14 3h7v7h-2V6.4l-5 5L12.6 10l5-5H14zM3 14h2v3.6l5-5 1.4 1.4-5 5H10v2H3z',
  pencil: 'M15.5 3.5l5 5L9 20H4v-5zm0 2.8L6 15.8V18h2.2l9.5-9.5z',
  mix: 'M6 3h2v6h2v2H4V9h2zm0 10h2v8H6zm10-10h2v10h2v2h-6v-2h2zm0 14h2v4h-2zM11 3h2v12h-2zm-1 14h4v2h-1v2h-2v-2h-1z',
  video: 'M3 5h18v14H3zm2 2v10h14V7zm5 2 5 3-5 3z',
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
  const cover = (playlist: Playlist): string =>
    playlist.image ? `background-image: url('${context.asset(playlist.image)}')` : gradient(playlist.colors);
  const nameOf = (playlist: Playlist): string =>
    context.locale === 'en' && playlist.english ? playlist.english : playlist.name;
  /** A track's own cover when we have it (covers Grégoire made himself, 3 December 2026), otherwise its gradient. */
  const coverOf = (track: Track): string =>
    track.cover
      ? `background-image: url('${context.asset(`images/screen/spotify/track-${track.cover}.webp`)}')`
      : trackCover(track);
  /** A liked track's green tick, otherwise the button that adds it. */
  const saved = (track: Track): string =>
    track.liked ? '<span class="sp-liked">✓</span>' : `<span class="sp-save">${icon(ICONS.plus)}</span>`;
  /** The library's order: the pinned playlists first. */
  const order = PLAYLISTS.map((_, index) => index).sort(
    (a, b) => Number(Boolean(PLAYLISTS[b]?.pinned)) - Number(Boolean(PLAYLISTS[a]?.pinned)),
  );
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
      <span class="sp-dots">•••</span>${icon('M15 5l-7 7 7 7', 'line')}${icon('M9 5l7 7-7 7', 'line dim')}
      <span class="sp-home">${icon(ICONS.home)}</span>
      <span class="sp-search">${icon(ICONS.search)}<span>${text.search}</span><i></i>${icon(ICONS.browse)}</span>
      <span class="sp-tools">${icon(ICONS.bell)}${icon(ICONS.friends)}<span class="sp-me" style="background: center / cover url('${context.asset('images/screen/avatar.webp')}')"></span></span>
    </div>
    <div class="sp-main">
      <aside class="sp-library">
        <div class="sp-library-head"><b>${text.library}</b><span class="sp-round">${icon(ICONS.plus)}</span>${icon(ICONS.expand)}</div>
        <div class="sp-chips">${text.chips.map((chip) => `<span>${chip}</span>`).join('')}<span class="sp-chip-more">›</span></div>
        <div class="sp-sortline">${icon(ICONS.search)}<span>${text.recent} ${icon(ICONS.queue)}</span></div>
        <div class="sp-lists" data-sp-lists></div>
      </aside>
      <section class="sp-view" data-sp-view></section>
      <aside class="sp-side" data-sp-side></aside>
    </div>
    <div class="sp-player">
      <div class="sp-now" data-sp-now></div>
      <div class="sp-controls">
        <div class="sp-buttons">${icon(ICONS.shuffle, 'green')}${icon(ICONS.previous)}<span class="sp-play" data-sp-play></span>${icon(ICONS.next)}${icon(ICONS.repeat)}</div>
        <div class="sp-progress"><span data-sp-at></span><span class="sp-bar"><i data-sp-bar></i></span><span data-sp-end></span></div>
      </div>
      <div class="sp-volume">${icon(ICONS.lyrics)}${icon(ICONS.queue)}${icon(ICONS.device)}${icon(ICONS.volume)}<span class="sp-bar small"><i style="width: 82%"></i></span>${icon(ICONS.mini)}${icon(ICONS.full)}</div>
    </div>`;
  const lists = body.querySelector<HTMLElement>('[data-sp-lists]');
  const view = body.querySelector<HTMLElement>('[data-sp-view]');
  const now = body.querySelector<HTMLElement>('[data-sp-now]');
  const side = body.querySelector<HTMLElement>('[data-sp-side]');
  const play = body.querySelector<HTMLElement>('[data-sp-play]');
  const atNode = body.querySelector<HTMLElement>('[data-sp-at]');
  const end = body.querySelector<HTMLElement>('[data-sp-end]');
  const bar = body.querySelector<HTMLElement>('[data-sp-bar]');

  const current = () => PLAYLISTS[playingList]?.tracks[playing];

  const drawLists = (): void => {
    if (!lists) return;
    lists.innerHTML = order
      .map((index) => {
        const playlist = PLAYLISTS[index];
        if (!playlist) return '';
        const liked = playlist.english === 'Liked Songs';
        return `
      <div class="sp-list${index === open ? ' on' : ''}"${playlist.tracks.length ? ` data-sp-list="${String(index)}"` : ''}>
        <span class="sp-cover${liked ? ' liked' : ''}" style="${cover(playlist)}">${liked ? '♥' : ''}</span>
        <span><b class="${index === playingList ? 'green' : ''}">${escape(nameOf(playlist))}</b><small>${playlist.pinned ? PIN : ''}${text.playlist} • ${escape(playlist.owner)}</small></span>
      </div>`;
      })
      .join('');
  };
  const drawView = (): void => {
    const playlist = PLAYLISTS[open];
    if (!view || !playlist) return;
    view.style.setProperty('--tint', playlist.colors[0]);
    view.innerHTML = `
      <div class="sp-sticky" data-sp-sticky><span class="sp-big-play" data-sp-big>${isPlaying && open === playingList ? '❚❚' : '▶'}</span><b>${escape(nameOf(playlist))}</b></div>
      <div class="sp-head">
        <span class="sp-cover big" style="${cover(playlist)}"></span>
        <div>
          <small class="sp-kind">${text.publicPlaylist}</small>
          <h1>${escape(nameOf(playlist))}</h1>
          ${playlist.description ? `<p>${escape(playlist.description)}</p>` : ''}
          <span class="sp-meta"><span class="sp-add-round">${icon(ICONS.plus)}</span>${playlist.owner === 'Spotify' ? `<span class="sp-owner-logo" style="${context.icon(6, 22)}"></span>` : `<span class="sp-me small" style="background: center / cover url('${context.asset('images/screen/avatar.webp')}')"></span>`}<b>${escape(playlist.owner)}</b>${playlist.count ? ` • ${text.tracks(playlist.count, length(playlist, context.locale))}` : ''}</span>
        </div>
      </div>
      <div class="sp-actions">
        <span class="sp-big-play" data-sp-big>${isPlaying && open === playingList ? '❚❚' : '▶'}</span>
        <span class="sp-cover tiny" style="${cover(playlist)}"></span>
        ${icon(ICONS.shuffle, 'green')}${icon(ICONS.download)}${icon(ICONS.invite)}<span class="sp-more">•••</span>
        <span class="sp-sort">${icon(ICONS.search)}${text.sort} ${icon(ICONS.queue)}</span>
      </div>
      <div class="sp-pills"><span>${icon(ICONS.plus)}${text.add}</span><span>${icon(ICONS.mix)}${text.mix}</span><span>${icon(ICONS.pencil)}${text.details}</span></div>
      <div class="sp-table">
        <div class="sp-row sp-row-head"><span>#</span><span>${text.title}</span><span>${text.album}</span><span>${text.added}</span><span>${icon(ICONS.clock)}</span></div>
        ${playlist.tracks
          .map((track, index) => {
            const added = playlist.added?.[index] ?? playlist.added?.at(-1);
            const when = playlist.ago ? playlist.ago[context.locale] : added ? day(added, context.locale) : '';
            return `
          <div class="sp-row${index === playing && open === playingList ? ' on' : ''}" data-sp-track="${String(index)}">
            <span>${index === playing && open === playingList && isPlaying ? '<i class="sp-eq"><b></b><b></b><b></b></i>' : String(index + 1)}</span>
            <span class="sp-track"><span class="sp-cover small" style="${coverOf(track)}"></span><span><b>${escape(track.title)}</b><small><i class="sp-mv">${icon(ICONS.video)}</i>${escape(track.artist)}</small></span></span>
            <span class="sp-album">${escape(track.album ?? track.title)}</span>
            <span>${when}</span>
            <span class="sp-length">${track.liked ? '<span class="sp-liked">✓</span>' : ''}${track.duration}</span>
          </div>`;
          })
          .join('')}
      </div>`;
  };
  const drawPlayer = (): void => {
    const track = current();
    const playlist = PLAYLISTS[playingList];
    if (!track || !playlist) return;
    if (now)
      now.innerHTML = `<span class="sp-cover mid" style="${coverOf(track)}"></span><span><b>${escape(track.title)}</b><small>${escape(track.artist)}</small></span>${saved(track)}`;
    if (play) play.textContent = isPlaying ? '❚❚' : '▶';
    const total = seconds(track.duration);
    if (atNode) atNode.textContent = clock(at);
    if (end) end.textContent = `-${clock(Math.max(0, total - at))}`;
    if (bar) bar.style.width = `${((at / Math.max(1, total)) * 100).toFixed(2)}%`;
  };
  /** The track playing, on the right: its cover large, its title, its artist. */
  const drawSide = (): void => {
    const track = current();
    const playlist = PLAYLISTS[playingList];
    if (!side || !track || !playlist) return;
    const artist = track.artist.split(',')[0] ?? track.artist;
    side.innerHTML = `
      <b class="sp-side-list">${escape(nameOf(playlist))}</b>
      <span class="sp-side-cover" style="${coverOf(track)}">${track.cover ? '' : `<i>${escape(track.title)}</i>`}</span>
      <span class="sp-pill">${icon(ICONS.video)}${text.video}</span>
      <div class="sp-side-title"><span><b>${escape(track.title)}</b><small>${escape(track.artist)}</small></span>${saved(track)}</div>
      <div class="sp-artist">
        <small>${text.artist}</small>
        <b>${escape(artist)}</b>
        <span>${text.follow}</span>
      </div>`;
  };
  /** The bar with the playlist's name, once its header has scrolled away. */
  const stick = (): void => {
    const sticky = view?.querySelector<HTMLElement>('[data-sp-sticky]');
    const head = view?.querySelector<HTMLElement>('.sp-head');
    if (view && sticky && head) sticky.classList.toggle('shown', view.scrollTop > head.offsetHeight - 64);
  };
  /** Down to the tracks, where Grégoire's screenshot shows the playlist (once on the screen: a detached element keeps no scroll). */
  const scrollToTracks = (): void => {
    const table = view?.querySelector<HTMLElement>('.sp-table');
    if (!view || !table) return;
    view.scrollTop = table.offsetTop - 64;
    stick();
  };
  view?.addEventListener('scroll', stick, { passive: true });
  const draw = (): void => {
    const top = view?.scrollTop ?? 0;
    drawLists();
    drawView();
    drawSide();
    drawPlayer();
    if (view) view.scrollTop = top;
    stick();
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
      if (view) view.scrollTop = 0;
      stick();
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

  let placed = false;
  return {
    element,
    focus: () => {
      if (placed) return;
      placed = true;
      if (PLAYLISTS[open]?.scrolled) scrollToTracks();
    },
    dispose: () => {
      window.clearInterval(timer);
    },
  };
};
