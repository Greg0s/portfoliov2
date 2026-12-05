/**
 * Grégoire's playlists on the screen's Spotify (office spec §6, « Les logiciels »), as he gave them on 2 December 2026:
 * Electro Chill opens first, on Vaitimbora, paused, as on his screenshot of 3 December 2026, with its tracks; Vaitimbora's
 * cover is cropped from it, the nine others are the full covers he gave on 5 December 2026 (480 px, so that they stay
 * sharp large on the right). « Coool » and « Coups de ❤ » show the first twenty tracks of the real ones (`count` is the whole
 * playlist's); the others are only in the library. « Coool » has its own cover, cropped from
 * his screenshot, and his other playlists theirs, his own photos (his screenshots and word of 3 December 2026); the
 * other tracks' covers are gradients of two colours, but for the three first of « Coool »: covers he made himself.
 */

export interface Track {
  title: string;
  artist: string;
  /** m:ss */
  duration: string;
  /** The album, when it isn't the single of the same name. */
  album?: string;
  /** Its cover, `public/images/screen/spotify/track-<cover>.webp`, otherwise a gradient. */
  cover?: string;
  /** In Grégoire's liked songs: a green tick before its length. */
  liked?: boolean;
}

export interface Playlist {
  name: string;
  /** Its name in English, when Spotify translates it. */
  english?: string;
  owner: string;
  description?: string;
  colors: [string, string];
  /** How many tracks the whole playlist has, and their length as Spotify shows it (`3 h 7 min`: hours, minutes). */
  count?: number;
  length?: [number, number];
  /** Its cover, a picture of `public/` (otherwise the gradient of `colors`). */
  image?: string;
  /** Pinned at the top of the library. */
  pinned?: boolean;
  /** The day the tracks shown were added, one per track (ISO dates); the last one repeats. */
  added?: string[];
  /** Or when, for them all, as Spotify words it for recent ones. */
  ago?: { fr: string; en: string };
  /** Opened scrolled down to its tracks, the playlist's name in the bar at the top (as on Grégoire's screenshot). */
  scrolled?: boolean;
  tracks: Track[];
  /** The track in the player, paused at `at` seconds. */
  paused?: number;
  at?: number;
}

export const PLAYLISTS: Playlist[] = [
  {
    name: 'Titres likés',
    english: 'Liked Songs',
    owner: 'Grégoire Tinnes',
    colors: ['#450af5', '#c4efd9'],
    pinned: true,
    tracks: [],
  },
  {
    // Opened first, on Vaitimbora, as on Grégoire's screenshot of 3 December 2026.
    name: 'Electro Chill',
    owner: 'Spotify',
    colors: ['#0b3f94', '#062a66'],
    image: 'images/screen/spotify/electro-chill.webp',
    pinned: true,
    scrolled: true,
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
  },
  {
    name: 'Coool',
    owner: 'Grégoire Tinnes',
    description: 'official and only cool-fresh-viby mood playlist',
    colors: ['#6f97c4', '#2b4f7a'],
    count: 66,
    length: [3, 7],
    image: 'images/screen/spotify-coool.webp',
    added: [
      '2023-06-20',
      '2023-06-20',
      '2023-06-20',
      '2023-06-20',
      '2023-07-02',
      '2023-07-02',
      '2023-08-14',
      '2023-09-03',
      '2023-09-03',
      '2023-10-21',
      '2023-11-12',
      '2023-12-30',
      '2024-02-08',
      '2024-03-17',
      '2024-05-04',
      '2024-06-22',
      '2024-09-01',
      '2025-01-11',
      '2025-04-26',
      '2025-07-19',
    ],
    tracks: [
      { title: 'Clouds', artist: 'BUNT., Nate Traveller', duration: '2:39', cover: 'clouds' },
      { title: 'Sunglasses', artist: 'Imanbek, Baby B3ns', duration: '2:29', cover: 'sunglasses' },
      { title: 'Big City Life', artist: 'Luude, Mattafix', duration: '2:27', cover: 'big-city-life' },
      { title: 'Baby Girl', artist: 'Disco Lines', duration: '1:51' },
      { title: 'High You Are (Branchez Remix)', artist: 'What So Not, Branchez', duration: '3:33' },
      { title: 'All Nighter', artist: 'Tiësto', duration: '2:14' },
      { title: 'MONEY ON THE DASH', artist: 'Elley Duhé, Whethan', duration: '2:25' },
      { title: 'Submarine', artist: 'Seeb, BANNERS, SUPER-Hi', duration: '3:23' },
      { title: 'Pink Soldiers', artist: 'Boris Way', duration: '2:15' },
      { title: 'We Ride', artist: 'NO SIGNE', duration: '2:47' },
      { title: 'Trouble (with Georgia Ku)', artist: 'Jonasu, Georgia Ku', duration: '2:19' },
      { title: 'I Feel The Magic', artist: 'Lucky Luke, Naeleck, ZHIKO', duration: '2:47' },
      { title: 'No Scrubs', artist: 'Unlike Pluto, Joanna Jones', duration: '3:21' },
      { title: 'Stay Mine', artist: 'Timmy Trumpet, AFROJACK', duration: '2:58' },
      { title: 'Moment', artist: 'BUNT.', duration: '3:05' },
      { title: '24', artist: 'SKAAR', duration: '2:37' },
      { title: 'Numb Little Bug', artist: 'Em Beihold', duration: '2:49' },
      { title: 'Overdrive (feat. Norma Jean Martine)', artist: 'Ofenbach, Norma Jean Martine', duration: '2:35' },
      { title: 'Check Out', artist: 'J. Worra, Leo Stannard', duration: '2:54' },
      { title: 'Free Like a Bird (feat. Larry Lynch)', artist: 'Chuck Wonderland, Larry Lynch', duration: '3:01' },
    ],
  },
  {
    name: 'Coups de ❤',
    owner: 'Grégoire Tinnes',
    description: 'my biggest all-time crushes',
    colors: ['#e5304f', '#7a1f8f'],
    image: 'images/screen/spotify/coups-de-coeur.webp',
    count: 85,
    added: [
      '2021-03-14',
      '2021-03-14',
      '2021-04-02',
      '2021-05-23',
      '2021-06-11',
      '2021-08-29',
      '2021-10-03',
      '2021-12-18',
      '2022-02-05',
      '2022-03-26',
      '2022-05-14',
      '2022-07-09',
      '2022-09-17',
      '2022-11-05',
      '2023-01-28',
      '2023-04-15',
      '2023-08-06',
      '2024-01-20',
      '2024-10-12',
      '2025-06-07',
    ],
    tracks: [
      { title: 'Burn the House Down', artist: 'EAJR', duration: '3:32' },
      { title: 'Marmalade (feat. Lil Yachty)', artist: 'Macklemore, Lil Yachty', duration: '4:21' },
      { title: 'So Much More Than This', artist: 'Grace VanderWaal', duration: '2:54' },
      { title: 'Believer', artist: 'Imagine Dragons', duration: '3:23' },
      { title: 'What Would I Change It To (feat. Aluna)', artist: 'Avicii, Aluna', duration: '3:05' },
      { title: 'Symphony (feat. Zara Larsson)', artist: 'Clean Bandit, Zara Larsson', duration: '3:32' },
      {
        title: 'Pretty Girl - Cheat Codes X CADE Remix',
        artist: 'Maggie Lindemann, Cheat Codes, CADE',
        duration: '3:13',
      },
      { title: 'Cheap Thrills', artist: 'Sia', duration: '3:31' },
      { title: 'Pure Grinding', artist: 'Avicii', duration: '2:51' },
      { title: 'I Gotta Feeling', artist: 'Black Eyed Peas', duration: '4:49' },
      { title: 'Yesterday (feat. Bebe Rexha)', artist: 'David Guetta, Bebe Rexha', duration: '4:03' },
      { title: 'Chained To The Rhythm', artist: 'Katy Perry, Skip Marley', duration: '3:57' },
      { title: 'Zonard', artist: '2TH, Archi', duration: '3:38' },
      { title: 'Stargazing', artist: 'Kygo, Justin Jesso', duration: '3:56' },
      { title: 'High On Life (feat. Bonn)', artist: 'Martin Garrix, Bonn', duration: '3:50' },
      { title: 'Ne fuis pas', artist: '2TH', duration: '3:38' },
      { title: 'Blinding Lights', artist: 'The Weeknd', duration: '3:21' },
      { title: 'The Lost Boy (Bonus Track)', artist: 'Greg Holden', duration: '3:28' },
      { title: 'Down', artist: 'Marian Hill', duration: '3:17' },
      { title: 'Fireflies', artist: 'Owl City', duration: '3:48' },
    ],
  },
  {
    name: 'Vibin House',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/vibin-house.webp',
    tracks: [],
  },
  {
    name: 'Super mega chill summer',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/super-mega-chill-summer.webp',
    tracks: [],
  },
  {
    name: 'Variété - French Mix',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/variete-french-mix.webp',
    tracks: [],
  },
  {
    name: 'Chill Hits',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/chill-hits.webp',
    tracks: [],
  },
  {
    name: 'Warm up',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/warm-up.webp',
    tracks: [],
  },
  {
    name: 'World Mix',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/world-mix.webp',
    tracks: [],
  },
  {
    name: 'Berges',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/berges.webp',
    tracks: [],
  },
  {
    name: 'full chill',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/full-chill.webp',
    tracks: [],
  },
  {
    name: 'Muzyka - Polish bops',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/muzyka.webp',
    tracks: [],
  },
  {
    name: 'High',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/high.webp',
    tracks: [],
  },
  {
    name: 'Jazzy Lounge',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/jazzy-lounge.webp',
    tracks: [],
  },
  {
    name: 'German Soft Vibes',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/german-soft-vibes.webp',
    tracks: [],
  },
  {
    name: 'Levitating Rock 🤙☁️',
    owner: 'Grégoire Tinnes',
    colors: ['#333', '#111'],
    image: 'images/screen/spotify/levitating-rock.webp',
    tracks: [],
  },
];
