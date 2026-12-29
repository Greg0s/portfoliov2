import { expect, test, type Page } from '@playwright/test';
import { trackErrors } from './helpers';

// The office's interactions (plan step 8), over its layers: the same HTML as the live office, without waiting for WebGL.
const OFFICE = './?office=layers#contact';

/** Opens the contact and waits for the camera to rest at the desk, with the office laid out. */
async function openOffice(page: Page, path = OFFICE): Promise<void> {
  await page.goto(path);
  await expect(page.locator('[data-journey-root]')).toHaveAttribute('data-anchor', '2', { timeout: 20_000 });
  await expect(page.locator('html')).toHaveAttribute('data-office', 'live', { timeout: 20_000 });
}

/** The screen's own pictures: the pages' captures (the wallpaper is always there). */
function captures(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (request) => {
    const url = request.url();
    if (url.includes('/images/screen/') && !url.includes('wallpaper')) urls.push(url);
  });
  return urls;
}

test.describe('on desktop', () => {
  test.skip(({ isMobile }) => isMobile, 'the screen answers the mouse');

  test('each link opens its page on the screen, and leaving closes it after 0.6 s', async ({ page }) => {
    const errors = trackErrors(page);
    // With the data saver on, nothing of the screen is loaded ahead (src/scene/ahead.ts): its captures wait for a hover.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'connection', { value: { saveData: true } });
    });
    const requested = captures(page);
    await openOffice(page);
    const desktop = page.locator('.office-screen .desktop');
    expect(requested).toEqual([]);

    for (const [name, tab] of [
      ['LinkedIn', 'LinkedIn'],
      ['GitHub', 'GitHub'],
      ['Instagram', 'Instagram'],
    ] as const) {
      await page.locator(`a[data-screen-page="${name}"]`).hover();
      await expect(desktop).toHaveAttribute('data-open', 'firefox');
      await expect(desktop.locator('.tab[data-active]')).toHaveAttribute('data-tab', tab);
      await expect(desktop.locator(`.page[data-page="${tab}"] img`).first()).toHaveJSProperty('complete', true);
    }
    expect(requested.length).toBeGreaterThan(0);

    // The email opens the mail app instead, and Firefox shrinks back; a link hovered next shrinks the mail app back.
    await page.locator('.email > a').hover();
    await expect(desktop).toHaveAttribute('data-open', 'mail');
    await expect(desktop.locator('[data-firefox]')).not.toHaveAttribute('data-shown');
    await page.locator('a[data-screen-page="LinkedIn"]').hover();
    await expect(desktop).toHaveAttribute('data-open', 'firefox');
    await expect(desktop.locator('[data-mail]')).not.toHaveAttribute('data-shown');
    await page.locator('.email > a').hover();
    await expect(desktop).toHaveAttribute('data-open', 'mail');
    await expect(desktop.locator('[data-firefox]')).not.toHaveAttribute('data-shown');

    // Away from the links, the window stays 0.6 s, then shrinks back. Timed in the page, from the pointer leaving the
    // link to the window closing: a busy runner delays the test's own steps, never the page's clock.
    await desktop.evaluate((node) => {
      const closed = new Promise<number>((resolve) => {
        let left = 0;
        document.querySelector('.email > a')?.addEventListener(
          'pointerout',
          () => {
            left = performance.now();
          },
          { once: true },
        );
        new MutationObserver((_, observer) => {
          if (node.getAttribute('data-open') !== '') return;
          observer.disconnect();
          resolve(performance.now() - left);
        }).observe(node, { attributeFilter: ['data-open'] });
      });
      Object.assign(window, { windowClosed: closed });
    });
    await page.mouse.move(700, 860);
    const stayed = await page.evaluate(() => (window as unknown as { windowClosed: Promise<number> }).windowClosed);
    expect(stayed).toBeGreaterThanOrEqual(590);
    expect(stayed).toBeLessThan(2000);
    await expect(desktop).toHaveAttribute('data-open', '');
    expect(errors).toEqual([]);
  });

  test('clicks open the windows and pick the tabs, and a hover hands back to them', async ({ page }) => {
    const errors = trackErrors(page);
    await openOffice(page);
    const desktop = page.locator('.office-screen .desktop');
    await expect(desktop).toHaveAttribute('data-screen-live', '');
    // Clicks dispatched, as for the bin: the head drifting toward the mouse keeps the target moving.
    await desktop.locator('[data-app="firefox"]').dispatchEvent('click');
    await expect(desktop).toHaveAttribute('data-open', 'firefox');
    await desktop.locator('.tab[data-tab="GitHub"]').dispatchEvent('click');
    await expect(desktop.locator('.tab[data-active]')).toHaveAttribute('data-tab', 'GitHub');

    // A hover takes over, then the screen goes back to the bare desktop, whatever was clicked before.
    await page.locator('a[data-screen-page="Instagram"]').hover();
    await expect(desktop.locator('.tab[data-active]')).toHaveAttribute('data-tab', 'Instagram');
    await page.mouse.move(700, 860);
    await expect(desktop).toHaveAttribute('data-open', '');

    // Thunderbird's icon opens the mail app, and closes it on a second click; Firefox's closes Firefox.
    await desktop.locator('[data-app="mail"]').dispatchEvent('click');
    await expect(desktop).toHaveAttribute('data-open', 'mail');
    await desktop.locator('[data-app="mail"]').dispatchEvent('click');
    await expect(desktop).toHaveAttribute('data-open', '');
    await desktop.locator('[data-app="firefox"]').dispatchEvent('click');
    await expect(desktop).toHaveAttribute('data-open', 'firefox');
    await desktop.locator('[data-app="firefox"]').dispatchEvent('click');
    await expect(desktop).toHaveAttribute('data-open', '');

    // Minimize sends a window back to the taskbar, its app still open; close closes it.
    await desktop.locator('[data-app="mail"]').dispatchEvent('click');
    await desktop.locator('.mail [data-window="minimize"]').dispatchEvent('click');
    await expect(desktop).toHaveAttribute('data-open', '');
    await expect(desktop.locator('[data-app="mail"]')).toHaveAttribute('data-running', '');
    await desktop.locator('[data-app="firefox"]').dispatchEvent('click');
    await desktop.locator('.firefox [data-window="close"]').dispatchEvent('click');
    await expect(desktop).toHaveAttribute('data-open', '');
    await expect(desktop.locator('[data-app="firefox"]')).not.toHaveAttribute('data-running');
    expect(errors).toEqual([]);
  });

  test('a page opened by a click waits for the wheel, and only a hover scrolls it by itself', async ({ page }) => {
    const errors = trackErrors(page);
    await openOffice(page);
    const desktop = page.locator('.office-screen .desktop');
    await expect(desktop).toHaveAttribute('data-screen-live', '');
    const github = desktop.locator('.page[data-page="GitHub"]');
    /** How far down the page is, by its own move and by the visitor's wheel. */
    const down = (): Promise<{ alone: number; byHand: number }> =>
      github.evaluate((node) => {
        const scroll = node.querySelector('.scroll');
        if (!scroll) throw new Error('no page');
        const { transform } = getComputedStyle(scroll);
        return {
          alone: transform === 'none' ? 0 : -new DOMMatrix(transform).m42,
          byHand: scroll.parentElement?.scrollTop ?? 0,
        };
      });
    const wheel = (deltaY: number): Promise<void> =>
      github.locator('img').first().dispatchEvent('wheel', { deltaY, bubbles: true, cancelable: true });

    await desktop.locator('[data-app="firefox"]').dispatchEvent('click');
    await desktop.locator('.tab[data-tab="GitHub"]').dispatchEvent('click');
    // Well past the 1.1 s after which a hovered page starts to move.
    await page.waitForTimeout(2000);
    expect(await down()).toEqual({ alone: 0, byHand: 0 });
    await wheel(200);
    expect(await down()).toEqual({ alone: 0, byHand: 200 });
    // Another tab and back: the page is where the visitor left it.
    await desktop.locator('.tab[data-tab="LinkedIn"]').dispatchEvent('click');
    await desktop.locator('.tab[data-tab="GitHub"]').dispatchEvent('click');
    expect(await down()).toEqual({ alone: 0, byHand: 200 });

    // Its link hovered: from the top, and by itself.
    await page.locator('a[data-screen-page="GitHub"]').hover();
    await expect.poll(async () => (await down()).byHand).toBe(0);
    await expect.poll(async () => (await down()).alone, { timeout: 8000 }).toBeGreaterThan(10);
    // Its tab clicked on the way: the page stops there, and the wheel takes it further.
    await desktop.locator('.tab[data-tab="GitHub"]').dispatchEvent('click');
    const stopped = await down();
    expect(stopped.alone).toBe(0);
    expect(stopped.byHand).toBeGreaterThan(5);
    await wheel(100);
    expect((await down()).byHand).toBeCloseTo(stopped.byHand + 100, 0);
    expect(errors).toEqual([]);
  });

  test('the head follows the mouse, holds still on the screen once the mouse rests there, and follows again once it has left', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await openOffice(page);
    const contact = page.locator('.contact');
    const lean = (): Promise<number> =>
      contact.evaluate((node) => parseFloat(getComputedStyle(node).getPropertyValue('--office-lean') || '0'));
    const desktop = page.locator('.office-screen .desktop');
    await expect(desktop).toHaveAttribute('data-screen-live', '');
    // The mouse in the middle of the scene: the head faces the window.
    await page.mouse.move(720, 450);
    await expect.poll(lean).toBeCloseTo(0, 0);
    // The mouse rests on the screen's wallpaper, no click: the head goes all the way to the screen (cropped on the
    // right at 1440 × 900), and the contact's text slides as far.
    const box = await desktop.boundingBox();
    if (!box) throw new Error('no screen');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect.poll(lean, { timeout: 4000 }).toBeGreaterThan(40);
    await page.waitForTimeout(1500);
    const leaned = await lean();
    // On the screen in use, the head holds still wherever the mouse goes on it.
    const at = await desktop.boundingBox();
    if (!at) throw new Error('no screen');
    await page.mouse.move(at.x + 40, at.y + at.height / 2, { steps: 4 });
    await page.waitForTimeout(600);
    // Within a pixel: without a GPU, a frame can take a second, so the spring's last tenths of a pixel may still be
    // settling; following the mouse would move the head by tens of pixels.
    expect(Math.abs((await lean()) - leaned)).toBeLessThan(1);
    // The mouse leaves the screen: a moment later, the head follows it again, here to the left.
    await page.mouse.move(200, 450);
    await page.waitForTimeout(500);
    expect(Math.abs((await lean()) - leaned)).toBeLessThan(1);
    await expect.poll(lean, { timeout: 4000 }).toBeLessThan(0);
    expect(errors).toEqual([]);
  });

  test('while the screen is in use, the wheel over it never moves the site', async ({ page }) => {
    const errors = trackErrors(page);
    await openOffice(page);
    const root = page.locator('[data-journey-root]');
    const icon = page.locator('.office-screen [data-app="spotify"]');
    const box = await icon.boundingBox();
    if (!box) throw new Error('no icon');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(800);
    const at = await icon.boundingBox();
    if (!at) throw new Error('no icon');
    await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
    await expect(page.locator('.office-screen .desktop')).toHaveAttribute('data-open', 'spotify');
    await page.waitForTimeout(900);
    // Over Spotify's tracks, past the end of the list both ways: the list scrolls, the site stays at the contact.
    const list = await page.locator('.office-screen [data-win="spotify"]').boundingBox();
    if (!list) throw new Error('no window');
    await page.mouse.move(list.x + list.width * 0.5, list.y + list.height * 0.5);
    const scrollY = await page.evaluate(() => window.scrollY);
    for (const dy of [600, 600, 600, 600, -600, -600, -600, -600, -600]) {
      await page.mouse.wheel(0, dy);
      await page.waitForTimeout(80);
    }
    await page.waitForTimeout(800);
    await expect(root).toHaveAttribute('data-anchor', '2');
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
    // Away from the screen, the wheel moves the site again.
    await page.mouse.move(200, 450, { steps: 4 });
    await page.waitForTimeout(1500);
    await page.mouse.wheel(0, -600);
    await expect(root).not.toHaveAttribute('data-anchor', '2');
    expect(errors).toEqual([]);
  });

  test('every icon of the taskbar opens its app, loaded only once it is wanted', async ({ page }) => {
    const errors = trackErrors(page);
    const chunks: string[] = [];
    page.on('request', (request) => {
      const match = /\/(terminal|explorer|notion|spotify)\.[\w-]+\.js$/.exec(request.url());
      if (match?.[1]) chunks.push(match[1]);
    });
    await openOffice(page);
    const desktop = page.locator('.office-screen .desktop');
    await expect(desktop).toHaveAttribute('data-screen-live', '');
    expect(chunks).toEqual([]);

    for (const app of [
      'explorer',
      'code',
      'figma',
      'blender',
      'spotify',
      'lightroom',
      'notion',
      'terminal',
      'discord',
    ]) {
      await desktop.locator(`[data-app="${app}"]`).dispatchEvent('click');
      await expect(desktop).toHaveAttribute('data-open', app);
      await expect(desktop.locator(`[data-app="${app}"]`)).toHaveAttribute('data-front', '');
    }
    expect(chunks).toEqual(expect.arrayContaining(['explorer', 'spotify', 'notion', 'terminal']));
    // Several windows at once: the one in front goes back to the taskbar on its icon's click, another comes forward.
    await desktop.locator('[data-app="discord"]').dispatchEvent('click');
    await expect(desktop.locator('[data-win="discord"]')).not.toHaveAttribute('data-shown');
    await expect(desktop.locator('[data-app="discord"]')).toHaveAttribute('data-running', '');
    await desktop.locator('[data-app="notion"]').dispatchEvent('click');
    await expect(desktop).toHaveAttribute('data-open', 'notion');
    // The close button closes the app: no more line under its icon.
    await desktop.locator('[data-win="notion"] [data-window="close"]').dispatchEvent('click');
    await expect(desktop.locator('[data-app="notion"]')).not.toHaveAttribute('data-running');
    // The Explorer opens a picture in Photos.
    await desktop.locator('[data-app="explorer"]').dispatchEvent('click');
    await desktop.locator('[data-ex-folder="frame"]').dispatchEvent('click');
    await desktop.locator('[data-ex-photo="2"]').dispatchEvent('click');
    await expect(desktop).toHaveAttribute('data-open', 'photos');
    await expect(desktop.locator('[data-ph-image]')).toHaveJSProperty('complete', true);
    // Photos has its own icon in the taskbar while it runs, hidden otherwise.
    await expect(desktop.locator('[data-app="photos"]')).toBeVisible();
    await expect(desktop.locator('[data-app="photos"]')).toHaveAttribute('data-front', '');
    await desktop.locator('[data-win="photos"] [data-window="close"]').dispatchEvent('click');
    await expect(desktop.locator('[data-app="photos"]')).toBeHidden();

    // A hover of the contact's links takes over, then the screen goes back to the bare desktop.
    await page.locator('a[data-screen-page="GitHub"]').hover();
    await expect(desktop).toHaveAttribute('data-open', 'firefox');
    await page.mouse.move(700, 860);
    await expect(desktop).toHaveAttribute('data-open', '');
    await expect(desktop.locator('[data-app="spotify"]')).toHaveAttribute('data-running', '');
    expect(errors).toEqual([]);
  });

  test('rm -rf /* in the terminal: the blue screen, then the PC restarts on another wallpaper', async ({ page }) => {
    const errors = trackErrors(page);
    await openOffice(page);
    const desktop = page.locator('.office-screen .desktop');
    await desktop.locator('[data-app="spotify"]').dispatchEvent('click');
    await desktop.locator('[data-app="terminal"]').dispatchEvent('click');
    await expect(desktop.locator('[data-term-input]')).toBeFocused();
    const before = await desktop.locator('.wallpaper').getAttribute('src');
    const scrolled = await page.evaluate(() => window.scrollY);
    // The keys stay in the terminal: the page does not move.
    await page.keyboard.type('ls');
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
    await expect(desktop.locator('.term-lines')).toContainText('README.md');
    await page.keyboard.type('rm -rf /*');
    await page.keyboard.press('Enter');
    await expect(desktop.locator('.crash.bsod')).toBeVisible();
    await expect(desktop.locator('.crash')).toHaveCount(0, { timeout: 20_000 });
    expect(await desktop.locator('.wallpaper').getAttribute('src')).not.toBe(before);
    await expect(desktop).toHaveAttribute('data-open', '');
    await expect(desktop.locator('[data-app="spotify"]')).not.toHaveAttribute('data-running');
    expect(errors).toEqual([]);
  });

  test('with every app open at once, Windows gives up and restarts', async ({ page }) => {
    await openOffice(page);
    const desktop = page.locator('.office-screen .desktop');
    const before = await desktop.locator('.wallpaper').getAttribute('src');
    for (const app of ['mail', 'explorer', 'code', 'figma', 'blender', 'spotify', 'lightroom', 'notion', 'terminal']) {
      await desktop.locator(`[data-app="${app}"]`).dispatchEvent('click');
      await expect(desktop).toHaveAttribute('data-open', app);
    }
    await expect(desktop).not.toHaveAttribute('data-frozen');
    await desktop.locator('[data-app="discord"]').dispatchEvent('click');
    await expect(desktop).toHaveAttribute('data-frozen', '');
    await expect(desktop.locator('.crash.bsod')).toBeVisible();
    await expect(desktop.locator('.crash')).toHaveCount(0, { timeout: 20_000 });
    expect(await desktop.locator('.wallpaper').getAttribute('src')).not.toBe(before);
    await expect(desktop).toHaveAttribute('data-open', '');
  });

  test("the clock's panel changes the scene's moment, for the rest of the visit", async ({ page }) => {
    await page.addInitScript(() => {
      const events: string[] = [];
      Object.assign(window, { events, umami: { track: (name: string) => events.push(name) } });
    });
    await openOffice(page, './?office=layers&heure=crepuscule#contact');
    const desktop = page.locator('.office-screen .desktop');
    await expect(desktop).toHaveAttribute('data-screen-live', '');
    await desktop.locator('.time').dispatchEvent('click');
    await expect(desktop).toHaveAttribute('data-moments-open', '');
    // A click elsewhere on the screen closes it.
    await desktop.locator('.wallpaper').dispatchEvent('click');
    await expect(desktop).not.toHaveAttribute('data-moments-open');
    // Only the light changes: the same pictures, the same wallpaper.
    const pictures = (): Promise<(string | null)[]> =>
      page.evaluate(() =>
        [
          ...document.querySelectorAll<HTMLImageElement>(
            '.office-live:last-child .office-layer-picture, .office-live:last-child .wallpaper',
          ),
        ].map((image) => image.getAttribute('src')),
      );
    const before = await pictures();
    await desktop.locator('.time').dispatchEvent('click');
    await desktop.locator('[data-moment-choice="nuit"]').dispatchEvent('click');
    await expect(desktop).not.toHaveAttribute('data-moments-open');
    // The office at night fades in over the one at dusk, which then goes.
    await expect(page.locator('html')).toHaveAttribute('data-moment', 'nuit', { timeout: 20_000 });
    await expect(page.locator('.office-live')).toHaveCount(1, { timeout: 10_000 });
    await expect(page.locator('.office-screen [data-clock]')).toHaveText('23:10');
    expect(await pictures()).toEqual(before);
    expect(await page.evaluate(() => (window as unknown as { events: string[] }).events)).toContain('moment');
    // The choice holds for the visit, over the hour.
    await openOffice(page, './?office=layers#contact');
    await expect(page.locator('html')).toHaveAttribute('data-moment', 'nuit');
    await expect(page.locator('.office-screen [data-clock]')).toHaveText('23:10');
    await expect(page.locator('html')).toHaveAttribute('data-moment-chosen', '');
  });

  test("the clock's panel goes back to the visitor's own time", async ({ page }) => {
    // At 10 am, the visitor's moment is dawn; they had chosen the night.
    await page.clock.install({ time: new Date(2026, 11, 7, 10, 0, 0) });
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1');
        sessionStorage.setItem('heure', 'nuit');
      }
    });
    await openOffice(page, './?office=layers#contact');
    await expect(page.locator('html')).toHaveAttribute('data-moment', 'nuit');
    const desktop = page.locator('.office-screen .desktop');
    await expect(desktop).toHaveAttribute('data-screen-live', '');
    await expect(desktop.locator('[data-moment-choice]')).toHaveCount(4);
    await desktop.locator('.time').dispatchEvent('click');
    await desktop.locator('[data-moment-choice="actuelle"]').dispatchEvent('click');
    await expect(page.locator('html')).toHaveAttribute('data-moment', 'aube', { timeout: 20_000 });
    await expect(page.locator('html')).not.toHaveAttribute('data-moment-chosen');
    expect(await page.evaluate(() => sessionStorage.getItem('heure'))).toBeNull();
    await page.clock.runFor(5000);
    await expect(page.locator('.office-live')).toHaveCount(1, { timeout: 10_000 });
    await expect(page.locator('.office-screen [data-clock]')).toHaveText('10:00');
  });

  test('the hour that turns during the visit fades the office into the next moment', async ({ page }) => {
    await page.clock.install({ time: new Date(2026, 11, 7, 19, 59, 0) });
    await openOffice(page, './?office=layers#contact');
    await expect(page.locator('html')).toHaveAttribute('data-moment', 'crepuscule');
    await page.clock.fastForward('01:05');
    await expect(page.locator('html')).toHaveAttribute('data-moment', 'nuit', { timeout: 20_000 });
    await expect(page.locator('.office-live')).toHaveCount(1, { timeout: 10_000 });
    // Brought by the hour, the moment is not kept as a choice.
    expect(await page.evaluate(() => sessionStorage.getItem('heure'))).toBeNull();
  });

  test('the sky lives with the office, not on its own at every frame of the screen', async ({ page }) => {
    await openOffice(page, './?office=layers&heure=crepuscule#contact');
    const sky = (): Promise<{ running: number; times: number[] }> =>
      page.evaluate(() => {
        const life = document.getAnimations().filter((animation) => {
          const { target } = animation.effect as KeyframeEffect;
          return target?.closest('.office-frame') && animation.effect?.getTiming().iterations === Infinity;
        });
        return {
          running: life.filter(({ playState }) => playState === 'running').length,
          times: life.map(({ currentTime }) => Number(currentTime)),
        };
      });
    const first = await sky();
    expect(first.times.length).toBeGreaterThan(5);
    expect(first.running).toBe(0);
    await expect.poll(async () => Math.min(...(await sky()).times)).toBeGreaterThan(Math.max(...first.times));
  });

  test('the time-lapse ends on the light the sky keeps', async ({ page }) => {
    await openOffice(page, './?office=layers&heure=crepuscule#contact');
    const desktop = page.locator('.office-screen .desktop');
    await expect(desktop).toHaveAttribute('data-screen-live', '');
    await desktop.locator('.time').dispatchEvent('click');
    await desktop.locator('[data-moment-choice="aube"]').dispatchEvent('click');
    await page.waitForFunction(() => document.querySelectorAll('.office-live').length === 2);
    // The sky's glow and stars at the time-lapse's last instant, then once it is over, their twinkle held still.
    const jumps = await page.evaluate(async () => {
      const incoming = [...document.querySelectorAll('.office-live')].pop();
      const sky = [...(incoming?.querySelectorAll('.office-frame:first-child .office-round') ?? [])];
      const animations = (): Animation[] => sky.flatMap((node) => node.getAnimations());
      const passing = (): Animation[] =>
        animations().filter((animation) => animation.effect?.getComputedTiming().iterations === 1);
      while (passing().length === 0) await new Promise(requestAnimationFrame);
      for (const animation of animations()) animation.pause();
      const ending = passing();
      for (const animation of ending) animation.currentTime = Number(animation.effect?.getComputedTiming().endTime) - 1;
      const light = (): number[] => sky.map((node) => Number(getComputedStyle(node).opacity));
      const last = light();
      for (const animation of ending) animation.finish();
      return light().map((opacity, i) => Math.abs(opacity - (last[i] ?? 0)));
    });
    expect(jumps.length).toBeGreaterThan(10);
    // Before the fix, the glow fell from 1 to 0.5 (Grégoire's report of 29 December 2026).
    expect(Math.max(...jumps)).toBeLessThan(0.02);
  });

  test('emptying the Recycle Bin goes dark, draws again, then owns up that nothing happened', async ({ page }) => {
    // Umami's stand-in: the bin's opening and its emptying are counted (src/motion/analytics.ts).
    await page.addInitScript(() => {
      const events: string[] = [];
      Object.assign(window, { events, umami: { track: (name: string) => events.push(name) } });
    });
    const events = (): Promise<string[]> => page.evaluate(() => (window as unknown as { events: string[] }).events);
    await openOffice(page);
    // Clicks dispatched rather than made with the mouse: the head follows the mouse and drifts toward each click by a
    // fraction of a pixel per frame, which Playwright's wait for a still target takes for motion.
    const desktop = page.locator('.office-screen .desktop');
    await expect(desktop).toHaveAttribute('data-bin-live', '');
    await desktop.locator('[data-bin]').dispatchEvent('click');
    await expect(desktop).toHaveAttribute('data-dialog-open', 'ask');

    // "Non" closes it.
    await desktop.locator('[data-dialog="ask"] .button[data-answer="no"]').dispatchEvent('click');
    await expect(desktop).toHaveAttribute('data-dialog-open', '');

    await desktop.locator('[data-bin]').dispatchEvent('click');
    // The darkest the veil gets, sampled at every frame: with the pictures in the cache, the dark lasts a frame or two.
    await page.evaluate(() => {
      const record = window as unknown as { darkest: number };
      record.darkest = 0;
      const veilNode = document.querySelector('[data-veil]');
      const sample = (): void => {
        if (veilNode) record.darkest = Math.max(record.darkest, Number(getComputedStyle(veilNode).opacity));
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    await desktop.locator('[data-dialog="ask"] [data-answer="yes"]').dispatchEvent('click');
    const veil = page.locator('[data-veil]');
    await expect(desktop).toHaveAttribute('data-dialog-open', 'done', { timeout: 10_000 });
    expect(await page.evaluate(() => (window as unknown as { darkest: number }).darkest)).toBeGreaterThan(0.5);
    await expect.poll(() => veil.evaluate((node) => Number(getComputedStyle(node).opacity))).toBe(0);
    // While the message is open, the Recycle Bin waits.
    await expect(desktop).not.toHaveAttribute('data-bin-live');
    await desktop.locator('[data-dialog="done"] .button[data-answer="ok"]').dispatchEvent('click');
    await expect(desktop).toHaveAttribute('data-bin-live', '');
    expect((await events()).filter((name) => name.startsWith('bin-'))).toEqual(['bin-open', 'bin-open', 'bin-empty']);
  });

  test('hovering a picture shows its cartel', async ({ page }) => {
    // Each frame draws one of its pictures at random: the middle one of each pool, Project Hail Mary for the poster.
    await page.addInitScript(() => {
      Math.random = () => 0.5;
    });
    await openOffice(page);
    const cartels = page.locator('.office-cartel');
    // The six frames of the wall and the small frame of the desk.
    await expect(cartels).toHaveCount(7);
    const poster = cartels.filter({ hasText: 'Projet Dernière Chance' });
    await expect(poster).toHaveCSS('opacity', '0');
    const hit = poster.locator('xpath=preceding-sibling::*[contains(@class, "office-cartel-hit")][1]');
    const box = await hit.boundingBox();
    if (!box) throw new Error('no hit area for the poster');
    await page.mouse.move(box.x + 20, box.y + box.height - 20);
    await expect(poster).toHaveAttribute('data-open', '');
    // Neither the frame's type nor, on the French site, the original title.
    await expect(poster).not.toContainText('Affiche de film');
    await expect(poster).not.toContainText('Project Hail Mary');
    await page.mouse.move(700, 860);
    await expect(poster).not.toHaveAttribute('data-open');
  });

  test('a photo with a post on Instagram links to it, under the disc', async ({ page }) => {
    // The middle photo of the desk's pool: Chasing souls, which has a post; Project Hail Mary, on the wall, has none.
    await page.addInitScript(() => {
      Math.random = () => 0.5;
    });
    await openOffice(page);
    const cartel = page.locator('.office-cartel', { hasText: 'Chasing souls' });
    const hit = cartel.locator('xpath=preceding-sibling::*[contains(@class, "office-cartel-hit")][1]');
    await expect(hit).toHaveAttribute('href', 'https://www.instagram.com/p/DJ9jaq7vFbQ/');
    await expect(hit).toHaveAttribute('target', '_blank');
    await expect(hit).toHaveAttribute('rel', 'noopener');
    const disc = page.locator('.office-disc');
    await expect(disc).toHaveText('Voir sur Instagram');
    await expect(disc).not.toHaveClass(/\bon\b/);
    const box = await hit.boundingBox();
    if (!box) throw new Error('no hit area for the desk');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect(disc).toHaveClass(/\bon\b/);
    await expect(cartel).toHaveAttribute('data-open', '');
    // A picture without a post stays as it was: no link, no disc.
    const poster = page.locator('.office-cartel', { hasText: 'Projet Dernière Chance' });
    const posterHit = poster.locator('xpath=preceding-sibling::*[contains(@class, "office-cartel-hit")][1]');
    await expect(posterHit).not.toHaveAttribute('href');
    const posterBox = await posterHit.boundingBox();
    if (!posterBox) throw new Error('no hit area for the poster');
    await page.mouse.move(posterBox.x + 20, posterBox.y + posterBox.height - 20);
    await expect(poster).toHaveAttribute('data-open', '');
    await expect(disc).not.toHaveClass(/\bon\b/);
  });

  test('the copy icon turns into a check for 1.8 s', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'the clipboard permission is a Chromium one');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openOffice(page);
    const button = page.getByRole('button', { name: 'Copier l’adresse' });
    await button.click();
    await expect(button).toHaveAttribute('data-copied', '');
    await page.waitForTimeout(1200);
    await expect(button).toHaveAttribute('data-copied', '');
    await expect(button).not.toHaveAttribute('data-copied', { timeout: 2000 });
  });
});

test.describe('on phones', () => {
  test.skip(({ isMobile }) => !isMobile, 'the bubble is the phones’ way');

  /** Tilts the phone: left-right (`gamma`) and front-back (`beta`), in degrees. */
  const tiltPhone = async (page: Page, gamma: number, beta: number): Promise<void> => {
    await page.evaluate(
      (tilt) => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, ...tilt })),
      { gamma, beta },
    );
  };
  const leanOf = (page: Page): Promise<number> =>
    page
      .locator('.contact')
      .evaluate((node) => parseFloat(getComputedStyle(node).getPropertyValue('--office-lean') || '0'));

  /** Counts the browser's asks for the tilt, which then allows it, as Safari's `requestPermission` once allowed. */
  const countAsks = async (page: Page): Promise<void> => {
    await page.addInitScript(() => {
      Object.assign(DeviceOrientationEvent, {
        requestPermission: (): Promise<string> => {
          Object.assign(window, { tiltAsked: ((window as unknown as { tiltAsked?: number }).tiltAsked ?? 0) + 1 });
          return Promise.resolve('granted');
        },
      });
    });
  };
  const asks = (page: Page): Promise<number> =>
    page.evaluate(() => (window as unknown as { tiltAsked?: number }).tiltAsked ?? 0);

  test('the view follows the phone’s tilt, from the way it is held, without asking once the tilt comes', async ({
    page,
  }) => {
    await countAsks(page);
    const errors = trackErrors(page);
    await openOffice(page);
    // The way the phone is held is the rest: the view faces the window.
    await tiltPhone(page, 2, 60);
    await page.waitForTimeout(300);
    expect(await leanOf(page)).toBe(0);
    // Tilted to the right, the view goes right, and the contact's text slides with the desk.
    await tiltPhone(page, 20, 60);
    await expect.poll(() => leanOf(page), { timeout: 4000 }).toBeGreaterThan(5);
    // Back to the way it was held: the view comes back.
    await tiltPhone(page, 2, 60);
    await expect.poll(() => leanOf(page), { timeout: 4000 }).toBe(0);
    // The tilt came without asking (Chrome): a tap on the scene asks nothing.
    await page.locator('.contact').dispatchEvent('click');
    await page.waitForTimeout(200);
    expect(await asks(page)).toBe(0);
    expect(errors).toEqual([]);
  });

  test('where no tilt comes before the visitor allows it (Safari), the first tap on the scene asks, once', async ({
    page,
  }) => {
    await countAsks(page);
    const errors = trackErrors(page);
    await openOffice(page);
    expect(await asks(page)).toBe(0);
    await page.locator('.contact').dispatchEvent('click');
    await page.locator('.contact').dispatchEvent('click');
    await expect.poll(() => asks(page)).toBe(1);
    expect(errors).toEqual([]);
  });

  test('a tap on the address opens the bubble, and "Copier" says "Copié", then closes it', async ({
    page,
    context,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'the clipboard permission is a Chromium one');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openOffice(page);
    const email = page.locator('[data-email]').first();
    await email.locator(':scope > a').tap();
    await expect(email).toHaveAttribute('data-bubble-open', '');
    await expect(page.getByRole('link', { name: 'Envoyer un mail' })).toBeVisible();
    await page.getByRole('button', { name: 'Copier', exact: true }).tap();
    await expect(page.getByRole('button', { name: 'Copié', exact: true })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('gregoire.tinnes@gmail.com');
    await expect(email).not.toHaveAttribute('data-bubble-open', { timeout: 2000 });

    // A tap elsewhere closes it too.
    await email.locator(':scope > a').tap();
    await expect(email).toHaveAttribute('data-bubble-open', '');
    const section = await page.locator('.contact').boundingBox();
    await page.locator('.contact').tap({ position: { x: 24, y: (section?.height ?? 600) - 80 } });
    await expect(email).not.toHaveAttribute('data-bubble-open');

    // The links open directly, and the Recycle Bin stays still.
    await expect(page.locator('a[data-screen-page="LinkedIn"]')).toHaveAttribute('href', /linkedin\.com/);
    await expect(page.locator('.office-screen .desktop')).not.toHaveAttribute('data-bin-live');
  });

  test('a tap on the desk’s photo opens its cartel, with the link to its post', async ({ page }) => {
    await page.addInitScript(() => {
      Math.random = () => 0.5;
    });
    await openOffice(page);
    const cartel = page.locator('.office-cartel', { hasText: 'Chasing souls' });
    const hit = cartel.locator('xpath=preceding-sibling::*[contains(@class, "office-cartel-hit")][1]');
    // The photo opens its cartel, not the post.
    await expect(hit).not.toHaveAttribute('href');
    const box = await hit.boundingBox();
    if (!box) throw new Error('no hit area for the desk');
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(cartel).toHaveAttribute('data-open', '');
    const link = cartel.locator('a.office-cartel-link');
    await expect(link).toHaveText('Voir sur Instagram');
    await expect(link).toHaveAttribute('href', 'https://www.instagram.com/p/DJ9jaq7vFbQ/');
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener');
    await expect(link).toHaveCSS('pointer-events', 'auto');
    // The post opens in a new tab (served here, so that the test stays offline).
    await page.context().route('https://www.instagram.com/**', (route) => route.fulfill({ body: 'post' }));
    const [popup] = await Promise.all([page.waitForEvent('popup'), link.tap()]);
    await popup.waitForURL('https://www.instagram.com/p/DJ9jaq7vFbQ/');
    await popup.close();
  });

  test('a tap on the screen opens the pages in turn, the next tap closes, the email left out', async ({ page }) => {
    const errors = trackErrors(page);
    const requested = captures(page);
    await openOffice(page);
    const desktop = page.locator('.office-screen .desktop');
    const active = desktop.locator('[data-tab][data-active]');
    // Away from the taskbar's clock and the Recycle Bin: the middle of the screen.
    const tapScreen = async (): Promise<void> => {
      const box = await page.locator('.office-screen').boundingBox();
      if (!box) throw new Error('no screen');
      await page.touchscreen.tap(box.x + box.width * 0.5, box.y + box.height * 0.45);
    };
    for (const tab of ['LinkedIn', 'GitHub', 'CV', 'Instagram', 'LinkedIn']) {
      await tapScreen();
      await expect(desktop).toHaveAttribute('data-open', 'firefox');
      await expect(active).toHaveAttribute('data-tab', tab);
      await tapScreen();
      await expect(desktop).toHaveAttribute('data-open', '');
    }
    await expect(desktop).not.toHaveAttribute('data-mail-seen');
    expect(requested.some((url) => url.includes('instagram'))).toBe(true);
    expect(errors).toEqual([]);
  });
});
