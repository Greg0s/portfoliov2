import { expect, test, type Page } from '@playwright/test';
import { trackErrors } from './helpers';

// The cards' video loops (src/scene/journey/card-loops.ts): only the card in front plays its loop, over its cover.

const lyrix = '[data-project="0"] video[data-loop]';

/** Opens the home on the ring, Lyrix (the first project, which has a loop) in front. */
async function openRing(page: Page): Promise<void> {
  await page.goto('./#lyrix');
  await expect(page.locator('html')).toHaveAttribute('data-journey', 'on');
  await expect(page.locator('[data-project="0"]')).toHaveClass(/\blit\b/, { timeout: 20_000 });
}

/** Where the video is in its loop, in s. */
const timeOf = (page: Page): Promise<number> =>
  page.locator(lyrix).evaluate((video: HTMLVideoElement) => video.currentTime);

test('the card in front plays its loop, and stops when it leaves the front', async ({ page }) => {
  const errors = trackErrors(page);
  await openRing(page);
  const video = page.locator(lyrix);
  await expect(video).toHaveClass(/\bon\b/, { timeout: 20_000 });
  await expect(video).toHaveAttribute('src', /\/videos\/cards\/lyrix-(?:desktop|mobile)-(?:av1|h264)\.mp4$/);
  await expect.poll(() => timeOf(page), { timeout: 10_000 }).toBeGreaterThan(0.5);
  // The next project comes in front: the loop fades out, stops and goes back to its first frame, the cover's.
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-project="1"]')).toHaveClass(/\blit\b/, { timeout: 10_000 });
  await expect(video).not.toHaveClass(/\bon\b/);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  await expect.poll(() => timeOf(page)).toBe(0);
  expect(errors).toEqual([]);
});

test.describe('with “reduce motion”', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the cards keep their cover and load no video', async ({ page }) => {
    await page.goto('./#lyrix');
    await page.waitForTimeout(4000);
    await expect(page.locator(lyrix)).not.toHaveAttribute('src', /./);
  });
});
