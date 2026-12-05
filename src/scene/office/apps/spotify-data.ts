/**
 * Grégoire's playlists on the screen's Spotify (office spec §6, « Les logiciels »), as he gave them on 2 December 2026.
 * Only Electro Chill opens (his choice of 3 December 2026): on Vaitimbora, paused, as on his screenshot of 3 December
 * 2026, with its tracks. Vaitimbora's cover is cropped from that screenshot; the nine others are the full covers he gave
 * on 5 December 2026 (480 px, so that they stay sharp large on the right). The library's other playlists show only their
 * covers, his own photos (his screenshots and word of 3 December 2026).
 */

export interface Track {
  title: string;
  artist: string;
  /** m:ss */
  duration: string;
  /** The album, when it isn't the single of the same name. */
  album?: string;
  /** Its cover, `public/images/screen/spotify/track-<cover>.webp`. */
  cover: string;
  /** In Grégoire's liked songs: a green tick before its length. */
  liked?: boolean;
}

/** A playlist of the library. */
export interface Playlist {
  name: string;
  /** Its name in English, when Spotify translates it. */
  english?: string;
  owner: string;
  colors: [string, string];
  /** Its cover, a picture of `public/` (otherwise the gradient of `colors`). */
  image?: string;
  /** Pinned at the top of the library. */
  pinned?: boolean;
}

/** The playlist that opens, scrolled down to its tracks, its name in the bar at the top (as on Grégoire's screenshot). */
export interface OpenPlaylist extends Playlist {
  /** When its tracks were added, as Spotify words it for recent ones. */
  ago: { fr: string; en: string };
  tracks: Track[];
  /** The track in the player, paused at `at` seconds. */
  paused: number;
  at: number;
}

export const ELECTRO_CHILL: OpenPlaylist = {
  name: 'Electro Chill',
  owner: 'Spotify',
  colors: ['#0b3f94', '#062a66'],
  image: 'images/screen/spotify/electro-chill.webp',
  pinned: true,
  ago: { fr: 'il y a 2 semaines', en: '2 weeks ago' },
  paused: 9,
  at: 2,
  tracks: [
    { title: 'Disfruto', artist: 'French Fuse, Blackrose', duration: '3:26', cover: 'disfruto' },
    { title: 'Una Mattina', artist: 'Lynnic', duration: '3:20', cover: 'una-mattina' },
    { title: 'Too Sweet', artist: 'Trinix, The Macarons Project', duration: '2:44', cover: 'too-sweet', liked: true },
    { title: 'Voyage Voyage', artist: 'NOVEMBER KID', duration: '2:26', cover: 'voyage-voyage', liked: true },
    { title: 'Children', artist: 'H:dn', duration: '2:28', cover: 'children' },
    { title: 'gravity', artist: 'all things break', duration: '3:50', cover: 'gravity' },
    {
      title: 'Veridis Quo - Edit',
      artist: 'Daft Punk',
      album: 'Veridis Quo (Edit)',
      duration: '2:44',
      cover: 'veridis-quo',
      liked: true,
    },
    { title: 'Because You Move Me', artist: 'Tinlicker, Helsloot', duration: '3:16', cover: 'because-you-move-me' },
    { title: 'Spellbound', artist: 'oskar med k', album: 'feel', duration: '2:18', cover: 'spellbound' },
    { title: 'Vaitimbora', artist: 'Trinix, Mari Froes', duration: '2:15', cover: 'vaitimbora' },
  ],
};

export const PLAYLISTS: Playlist[] = [
  {
    name: 'Titres likés',
    english: 'Liked Songs',
    owner: 'Grégoire Tinnes',
    colors: ['#450af5', '#c4efd9'],
    pinned: true,
  },
  ELECTRO_CHILL,
  {
    name: 'Coool',
    owner: 'Grégoire Tinnes',
    colors: ['#6f97c4', '#2b4f7a'],
    image: 'images/screen/spotify-coool.webp',
  },
  {
    name: 'Coups de ❤',
    owner: 'Grégoire Tinnes',
    colors: ['#e5304f', '#7a1f8f'],
    image: 'images/screen/spotify/coups-de-coeur.webp',
  },
  {
    name: 'Vibin House',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/vibin-house.webp',
  },
  {
    name: 'Super mega chill summer',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/super-mega-chill-summer.webp',
  },
  {
    name: 'Variété - French Mix',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/variete-french-mix.webp',
  },
  {
    name: 'Chill Hits',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/chill-hits.webp',
  },
  {
    name: 'Warm up',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/warm-up.webp',
  },
  {
    name: 'World Mix',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/world-mix.webp',
  },
  {
    name: 'Berges',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/berges.webp',
  },
  {
    name: 'full chill',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/full-chill.webp',
  },
  {
    name: 'Muzyka - Polish bops',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/muzyka.webp',
  },
  {
    name: 'High',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/high.webp',
  },
  {
    name: 'Jazzy Lounge',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/jazzy-lounge.webp',
  },
  {
    name: 'German Soft Vibes',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/german-soft-vibes.webp',
  },
  {
    name: 'Levitating Rock 🤙☁️',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/levitating-rock.webp',
  },
];
