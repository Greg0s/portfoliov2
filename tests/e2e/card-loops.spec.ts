import { expect, test, type Page } from '@playwright/test';
import { trackErrors } from './helpers';

// The cards' video loops (src/scene/journey/card-loops.ts): a card plays its loop, over its cover, while it is in
// sight: it starts as the card comes in, before it is in front, and plays on as it leaves, until it is blurred behind
// or off the screen.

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

test('the card in front plays its loop, on while it leaves the front, then stops', async ({ page }) => {
  const errors = trackErrors(page);
  await openRing(page);
  const video = page.locator(lyrix);
  await expect(video).toHaveClass(/\bon\b/, { timeout: 20_000 });
  await expect(video).toHaveAttribute('src', /\/videos\/cards\/lyrix-(?:desktop|mobile)-(?:av1|h264)\.mp4$/);
  await expect.poll(() => timeOf(page), { timeout: 10_000 }).toBeGreaterThan(0.5);
  // The next project comes in front: the loop plays on while its card moves away (Grégoire, 2 December 2026)…
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  const leaving = await video.evaluate((v: HTMLVideoElement) => ({ on: v.classList.contains('on'), paused: v.paused }));
  expect(leaving).toEqual({ on: true, paused: false });
  // …then, once it is behind, fades out, stops and goes back to its first frame, the cover's.
  await expect(page.locator('[data-project="1"]')).toHaveClass(/\blit\b/, { timeout: 10_000 });
  await expect(video).not.toHaveClass(/\bon\b/);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  await expect.poll(() => timeOf(page)).toBe(0);
  expect(errors).toEqual([]);
});

test('the card that comes in starts its loop on its way, before it is in front', async ({ page }) => {
  const errors = trackErrors(page);
  await openRing(page);
  await expect(page.locator(lyrix)).toHaveClass(/\bon\b/, { timeout: 20_000 });
  // Whether the next card was already in front when its loop showed (Grégoire, 4 December 2026).
  await page.evaluate(() => {
    const item = document.querySelector<HTMLElement>('[data-project="1"]');
    const video = item?.querySelector('video[data-loop]');
    if (!item || !video) return;
    new MutationObserver((_, observer) => {
      if (!video.classList.contains('on')) return;
      document.documentElement.dataset.loopShownLit = String(item.classList.contains('lit'));
      observer.disconnect();
    }).observe(video, { attributes: true, attributeFilter: ['class'] });
  });
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('html')).toHaveAttribute('data-loop-shown-lit', 'false', { timeout: 10_000 });
  await expect(page.locator('[data-project="1"] video[data-loop]')).not.toHaveJSProperty('paused', true);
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
