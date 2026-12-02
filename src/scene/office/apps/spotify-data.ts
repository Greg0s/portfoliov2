/**
 * Grégoire's playlists on the screen's Spotify (office spec §6, « Les logiciels »). A cover is a picture of `public/` or, without one,
 * a gradient of the two colours. The playlist with `paused` opens first, on that track, paused at `at` seconds.
 */

export interface Track {
  title: string;
  artist: string;
  album: string;
  /** m:ss */
  duration: string;
  cover?: string;
  colors?: [string, string];
}

export interface Playlist {
  name: string;
  description?: string;
  cover?: string;
  colors: [string, string];
  tracks: Track[];
  paused?: number;
  at?: number;
}

export const PLAYLISTS: Playlist[] = [
  {
    name: 'Coup de cœur',
    colors: ['#c0392b', '#5b1a6b'],
    paused: 2,
    at: 72,
    tracks: [
      { title: 'Titre 1', artist: 'Artiste', album: 'Album', duration: '3:24' },
      { title: 'Titre 2', artist: 'Artiste', album: 'Album', duration: '4:02' },
      { title: 'Titre 3', artist: 'Artiste', album: 'Album', duration: '3:47' },
      { title: 'Titre 4', artist: 'Artiste', album: 'Album', duration: '2:58' },
      { title: 'Titre 5', artist: 'Artiste', album: 'Album', duration: '3:31' },
      { title: 'Titre 6', artist: 'Artiste', album: 'Album', duration: '4:15' },
    ],
  },
  {
    name: 'cooool',
    colors: ['#1e88e5', '#00bfa5'],
    tracks: [
      { title: 'Titre 1', artist: 'Artiste', album: 'Album', duration: '3:12' },
      { title: 'Titre 2', artist: 'Artiste', album: 'Album', duration: '3:55' },
      { title: 'Titre 3', artist: 'Artiste', album: 'Album', duration: '2:49' },
    ],
  },
];
