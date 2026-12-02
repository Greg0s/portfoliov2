/**
 * The cards' video loops (main spec §7.3, journey spec §5.1): each project with `loop: true` has a short muted loop
 * that tours the product, recorded frame by frame and framed like its cover, whose first frame is the cover itself.
 * Only the card in front starts its loop: its video fades in over the cover as soon as it plays. When the card leaves
 * the front, its loop plays on while it moves away, until it is off a phone's screen or blurred behind on a desktop
 * (Grégoire, 2 December 2026), then fades out and rewinds; a dive or a hidden tab stops it at once. The video loads nothing before it is needed: the
 * loading-ahead queue (`src/scene/ahead.ts`) warms the loops of the card in front and of its two neighbours, and a
 * card that comes in front before that loads its own. With "reduce motion" or the data saver, the cover stays.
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
export function loopCodec(): Promise<LoopCodec> {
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
export function loopsAllowed(): boolean {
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
   * The card now in front, or -1 when none is (between cards, during a dive, away from the ring). A card that left the
   * front plays on while `keep` says it is still in sight; called on each frame of the ring.
   */
  front: (index: number, keep?: (index: number) => boolean) => void;
  /** Stops every loop, for good. */
  stop: () => void;
}

/** Plays the loop of the card in front of the journey under `root`, and only that one. */
export function cardLoops(root: ParentNode): CardLoops {
  const videos = videosOf(root);
  let current = -1;
  let stopped = false;
  /** The cards that left the front with their loop still playing. */
  let leaving: number[] = [];

  const rest = (video: HTMLVideoElement): void => {
    video.classList.remove('on');
    // Once faded out, back to its first frame, the cover's: a card that comes back in front starts over.
    window.setTimeout(() => {
      if (video.classList.contains('on')) return;
      video.pause();
      if (video.readyState > 0) video.currentTime = 0;
    }, 320);
  };

  const play = (index: number): void => {
    const video = videos[index];
    if (!video || stopped || document.hidden || !loopsAllowed()) return;
    void arm(video, false).then(() => {
      if (current !== index || stopped || document.hidden) return;
      video.play().then(
        () => {
          if (current === index && !stopped) video.classList.add('on');
        },
        () => undefined,
      );
    });
  };

  /** Out of the frame that asked: pause() and the classes may update the style. */
  const restLater = (indexes: number[]): void => {
    window.setTimeout(() => {
      for (const i of indexes) {
        const video = videos[i];
        if (video && i !== current && !leaving.includes(i)) rest(video);
      }
    }, 0);
  };

  const visibility = (): void => {
    if (document.hidden) {
      restLater(leaving.splice(0));
      const video = videos[current];
      if (video) rest(video);
    } else play(current);
  };
  document.addEventListener('visibilitychange', visibility);

  return {
    front(index, keep = () => false) {
      if (stopped) return;
      if (index !== current) {
        const was = current;
        current = index;
        leaving = leaving.filter((i) => i !== index);
        // The card that leaves plays on, if it was playing, while it is in sight.
        if (was >= 0 && videos[was]?.classList.contains('on')) leaving.push(was);
        else if (was >= 0) restLater([was]);
        // Out of the frame that asked: media queries, play() and the classes may all update the style.
        window.setTimeout(() => {
          if (!stopped && current === index) play(index);
        }, 0);
      }
      const gone = leaving.filter((i) => !keep(i));
      if (gone.length > 0) {
        leaving = leaving.filter((i) => !gone.includes(i));
        restLater(gone);
      }
    },
    stop() {
      stopped = true;
      leaving = [];
      document.removeEventListener('visibilitychange', visibility);
      for (const video of videos) {
        if (!video) continue;
        video.classList.remove('on');
        video.pause();
      }
    },
  };
}
