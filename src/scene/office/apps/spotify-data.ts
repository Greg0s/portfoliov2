/**
 * Grégoire's playlists on the screen's Spotify (office spec §6, « Les logiciels »), as he gave them on 2 December 2026:
 * « Coool » opens first, on Luude's Big City Life, paused. The two playlists show their first twenty tracks of the real
 * ones (`count` is the whole playlist's); the others are only in the library. Covers are gradients of two colours,
 * their pictures not being ours to copy.
 */

export interface Track {
  title: string;
  artist: string;
  /** m:ss */
  duration: string;
}

export interface Playlist {
  name: string;
  owner: string;
  description?: string;
  colors: [string, string];
  /** How many tracks the whole playlist has. */
  count?: number;
  tracks: Track[];
  /** The track in the player, paused at `at` seconds. */
  paused?: number;
  at?: number;
}

export const PLAYLISTS: Playlist[] = [
  {
    name: 'Coool',
    owner: 'Grégoire Tinnes',
    description: 'official and only cool-fresh-viby mood playlist',
    colors: ['#1fb8a6', '#2b4fd8'],
    count: 66,
    paused: 2,
    at: 51,
    tracks: [
      { title: 'Clouds', artist: 'BUNT., Nate Traveller', duration: '2:38' },
      { title: 'Sunglasses', artist: 'Imanbek, Baby B3ns', duration: '2:29' },
      { title: 'Big City Life', artist: 'Luude, Mattafix', duration: '2:26' },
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
    count: 85,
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
  { name: 'Club In Berlin', owner: 'Grégoire Tinnes', colors: ['#2a2a2a', '#c21a5a'], tracks: [] },
  { name: 'Electro Chill', owner: 'Spotify', colors: ['#4bd6c8', '#5a3fd6'], tracks: [] },
  { name: 'Vibin House', owner: 'Grégoire Tinnes', colors: ['#f29b38', '#d63c6b'], tracks: [] },
  { name: 'German Soft Vibes', owner: 'Grégoire Tinnes', colors: ['#9bc46a', '#2e6f5e'], tracks: [] },
];
