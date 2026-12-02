import { describe, expect, it } from 'vitest';
import { LOOP_SIZES, loopSize, loopUrl } from '../../src/scene/journey/card-loops';

describe('card loops', () => {
  it('takes the small loop while it stays sharp, the large one otherwise', () => {
    // A phone's card: 322 px at 2.6 device pixels per px, counted at 2 at most.
    expect(loopSize(322, 2.625)).toBe('mobile');
    // A desktop card: 551 px, sharp at 1, not at 2.
    expect(loopSize(551, 1)).toBe('mobile');
    expect(loopSize(551, 2)).toBe('desktop');
    expect(loopSize(LOOP_SIZES.mobile, 1)).toBe('mobile');
  });

  it('finds the loop under the site’s base', () => {
    expect(loopUrl('/', 'lyrix', 'desktop', 'av1')).toBe('/videos/cards/lyrix-desktop-av1.mp4');
    expect(loopUrl('/portfolio/', 'lyrix', 'mobile', 'h264')).toBe('/portfolio/videos/cards/lyrix-mobile-h264.mp4');
  });
});
