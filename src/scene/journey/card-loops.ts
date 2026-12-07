/**
 * The cards' video loops (main spec §7.3, journey spec §5.1): each project with `loop: true` has a short muted loop
 * that tours the product, recorded frame by frame and framed like its cover, whose first frame is the cover itself.
 * A card's loop plays while the card is in sight: it starts as the card comes in, still blurred on a desktop or as it
 * enters a phone's screen (Grégoire, 4 December 2026), and plays on as the card leaves the front, until it is blurred
 * behind or off the screen again (2 December 2026), then fades out and rewinds; a dive or a hidden tab stops it at
 * once. Its video fades in over the cover as soon as it plays. The video loads nothing before it is needed: the
 * loading-ahead queue (`src/scene/ahead.ts`) warms the loops of the card in front and of its two neighbours, a card
 * that plays warms its own neighbours, and a card that comes in before that loads its own. With "reduce motion" or the data saver, the cover stays.
 *
 * Each loop exists in two sizes (1120 px for a desktop card, 720 px for a phone's) and two codecs (AV1, lighter, and
 * H.264 where AV1 does not play smoothly, as on most Safari versions), in `public/videos/cards/`.
 */
import { prefersReducedMotion } from '../../motion/reducedMotion';
import { connection, sparing } from '../../lib/connection';

/** The two sizes of a loop: its width in px. */
export const LOOP_SIZES = { desktop: 1120, mobile: 720 } as const;
export type LoopSize = keyof typeof LOOP_SIZES;
export type LoopCodec = 'av1' | 'h264';

const AV1 = 'video/mp4; codecs="av01.0.08M.08"';

/** The size a card `cssWidth` px wide needs on a screen of `ratio` device pixels per px: the small one if it is sharp. */
export function loopSize(cssWidth: number, ratio: number): LoopSize {
  return cssWidth * Math.min(ratio || 1, 2) <= LOOP_SIZES.mobile * 1.1 ? 'mobile' : 'desktop';
}

/** A loop's file, under the site's base: `<base>/videos/cards/<slug>-<size>-<codec>.mp4`. */
export function loopUrl(base: string, slug: string, size: LoopSize, codec: LoopCodec): string {
  return `${base.replace(/\/$/, '')}/videos/cards/${slug}-${size}-${codec}.mp4`;
}

let codecFound: Promise<LoopCodec> | null = null;

/** AV1 where this browser decodes it smoothly at the loops' size, H.264 elsewhere. Asked once per document. */
function loopCodec(): Promise<LoopCodec> {
  codecFound ??= (async (): Promise<LoopCodec> => {
    if (!document.createElement('video').canPlayType(AV1)) return 'h264';
    if (!('mediaCapabilities' in navigator)) return 'av1';
    try {
      const info = await navigator.mediaCapabilities.decodingInfo({
        type: 'file',
        video: { contentType: AV1, width: 1120, height: 630, bitrate: 300_000, framerate: 60 },
      });
      return info.supported && info.smooth ? 'av1' : 'h264';
    } catch {
      return 'av1';
    }
  })();
  return codecFound;
}

/** Whether loops may play at all here: not with "reduce motion", nor with the data saver or a slow connection. */
function loopsAllowed(): boolean {
  return !prefersReducedMotion() && !sparing(connection());
}

/** The cards' videos of a page, in the ring's order. */
function videosOf(root: ParentNode): (HTMLVideoElement | null)[] {
  return [...root.querySelectorAll<HTMLElement>('[data-project]')].map((item) =>
    item.querySelector<HTMLVideoElement>('video[data-loop]'),
  );
}

/**
 * Gives `video` its source, at the size its card shows and in the codec this browser plays, and lets it load;
 * `warm` loads it all ahead (the queue), otherwise only what playing needs. Nothing happens a second time.
 */
async function arm(video: HTMLVideoElement, warm: boolean): Promise<void> {
  if (warm && video.preload !== 'auto') video.preload = 'auto';
  if (video.getAttribute('src')) return;
  const codec = await loopCodec();
  // Out of any frame: drawing a frame never reads the layout.
  await new Promise((resolve) => setTimeout(resolve, 0));
  const card = video.closest<HTMLElement>('a.card');
  const size = loopSize(card?.offsetWidth ?? 0, window.devicePixelRatio);
  const url = loopUrl(video.dataset.base ?? '', video.dataset.loop ?? '', size, codec);
  if (video.getAttribute('src')) return;
  video.preload = warm ? 'auto' : 'metadata';
  video.src = url;
}

/** Warms the loops of the card in front and of its two neighbours, for the loading-ahead queue. */
export async function warmLoops(root: ParentNode, front: number): Promise<void> {
  if (!loopsAllowed()) return;
  const videos = videosOf(root);
  const n = videos.length;
  for (const i of [front, front + 1, front - 1]) {
    const video = videos[((i % n) + n) % n];
    if (video) await arm(video, true);
  }
}

export interface CardLoops {
  /**
   * Called on each frame of the ring, with which cards are in sight (`index` → whether its loop should play): a card
   * starts its loop as it comes in, and stops it as it goes, at the same distance from the front either way.
   */
  show: (inSight: (index: number) => boolean) => void;
  /** Stops every loop, for good. */
  stop: () => void;
}

/** Plays the loops of the cards in sight on the journey under `root`, and only those. */
export function cardLoops(root: ParentNode): CardLoops {
  const videos = videosOf(root);
  const n = videos.length;
  let isStopped = false;
  /** The cards whose loop plays, or is about to. */
  const playing = new Set<number>();

  const rest = (index: number): void => {
    const video = videos[index];
    if (!video) return;
    video.classList.remove('on');
    // Once faded out, back to its first frame, the cover's: a card that comes back starts over.
    window.setTimeout(() => {
      if (playing.has(index) && !document.hidden) return;
      video.pause();
      if (video.readyState > 0) video.currentTime = 0;
    }, 320);
  };

  /** Loads ahead the loops of the cards on either side of `index`: the next one to come in is ready to play. */
  const warmAround = (index: number): void => {
    for (const i of [index + 1, index - 1]) {
      const video = videos[((i % n) + n) % n];
      if (video) void arm(video, true);
    }
  };

  const play = (index: number): void => {
    const video = videos[index];
    if (!video || isStopped || document.hidden || !loopsAllowed()) return;
    void arm(video, false).then(() => {
      if (!playing.has(index) || isStopped || document.hidden) return;
      video.play().then(
        () => {
          if (!playing.has(index) || isStopped) return;
          video.classList.add('on');
          warmAround(index);
        },
        () => undefined,
      );
    });
  };

  const visibility = (): void => {
    for (const i of playing) {
      if (document.hidden) rest(i);
      else play(i);
    }
  };
  document.addEventListener('visibilitychange', visibility);

  return {
    show(inSight) {
      if (isStopped) return;
      const comes: number[] = [];
      const goes: number[] = [];
      for (let i = 0; i < n; i += 1) {
        if (!videos[i]) continue;
        const isWanted = inSight(i);
        if (isWanted && !playing.has(i)) {
          playing.add(i);
          comes.push(i);
        } else if (!isWanted && playing.has(i)) {
          playing.delete(i);
          goes.push(i);
        }
      }
      if (comes.length === 0 && goes.length === 0) return;
      // Out of the frame that asked: media queries, play(), pause() and the classes may all update the style.
      window.setTimeout(() => {
        for (const i of goes) if (!playing.has(i)) rest(i);
        for (const i of comes) if (playing.has(i)) play(i);
      }, 0);
    },
    stop() {
      isStopped = true;
      playing.clear();
      document.removeEventListener('visibilitychange', visibility);
      for (const video of videos) {
        if (!video) continue;
        video.classList.remove('on');
        video.pause();
      }
    },
  };
}
