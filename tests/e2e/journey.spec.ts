import { expect, test, type Page } from '@playwright/test';
import { trackErrors } from './helpers';

// The journey's anchors: 0 is the opening, 1 the ring of projects around the planet, 2 the contact.
const RING = 1;
const CONTACT = 2;

/** The anchor the journey rests on, once it has settled there. */
async function expectAnchor(page: Page, anchor: number, timeout = 20_000): Promise<void> {
  await expect(page.locator('[data-journey-root]')).toHaveAttribute('data-anchor', String(anchor), { timeout });
}

/** Waits for the journey to start: it marks the page, then rests on an anchor. */
async function openJourney(page: Page, path = './'): Promise<void> {
  await page.goto(path);
  await expect(page.locator('html')).toHaveAttribute('data-journey', 'on');
  await expect(page.locator('[data-journey-root]')).not.toHaveAttribute('data-anchor', '');
}

/** The project in front on the ring, once it has turned there. */
async function expectFront(page: Page, project: number): Promise<void> {
  await expect(page.locator(`[data-project="${String(project)}"]`)).toHaveClass(/\blit\b/, { timeout: 10_000 });
}

/**
 * A swipe of a finger, `distance` px up (a negative distance swipes down), or to the left with `sideways`, drifting
 * `drift` px up on the way; `fast`, a flick. Returns how far the page scrolled while the finger was down.
 */
async function swipe(page: Page, distance: number, sideways = false, drift = 0, fast = false): Promise<number> {
  const cdp = await page.context().newCDPSession(page);
  const x = sideways ? (distance > 0 ? 340 : 50) : 195;
  const y = sideways ? 450 : distance > 0 ? 780 : 120;
  const steps = fast ? 2 : 10;
  const from = await page.evaluate(() => window.scrollY);
  let scrolled = 0;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= steps; i += 1) {
    const moved = (distance * i) / steps;
    const drifted = (drift * i) / steps;
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [sideways ? { x: x - moved, y: y - drifted } : { x, y: y - moved }],
    });
    if (fast) continue;
    await page.waitForTimeout(16);
    scrolled = Math.max(scrolled, Math.abs((await page.evaluate(() => window.scrollY)) - from));
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  return scrolled;
}

test('the journey starts on the opening and logs no error', async ({ page }) => {
  const errors = trackErrors(page);
  await openJourney(page);
  await expectAnchor(page, 0);
  await expect(page.locator('html')).toHaveAttribute('data-stars', 'webgl');
  expect(errors).toEqual([]);
});

test('the stars draw without Three.js', async ({ page }) => {
  // Every chunk that holds Three.js fails to load: the stars, in plain WebGL 2, draw all the same, and a visit whose
  // planet and office show as pictures never downloads it (24 November 2026).
  await page.route(/\/_astro\/[^/]+\.js$/, async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (body.includes('THREE.WebGLRenderer')) await route.abort();
    else await route.fulfill({ response, body });
  });
  await openJourney(page);
  await expect(page.locator('html')).toHaveAttribute('data-stars', 'webgl');
  await expect(page.locator('.scene-canvas')).toHaveCount(1);
});

test('a visit starts in the dark, then the planet, the name, the job, the header and the call show', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.goto('./');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-arrival', /^(waiting|playing)$/);
  await expect(page.locator('.night')).toBeVisible();
  // Once played, the opening is back to its own text and styles.
  await expect(html).not.toHaveAttribute('data-arrival', /.*/, { timeout: 10_000 });
  await expect(page.locator('.night')).toBeHidden();
  // Drawn in software, the planet keeps its image: the journey says so, and the arrival no longer waits for it.
  await expect(html).toHaveAttribute('data-planet-settled', 'image');
  const name = page.getByRole('heading', { level: 1, name: 'Grégoire Tinnes' });
  await expect(name).toBeVisible();
  expect(await name.evaluate((element) => element.innerHTML)).toBe('Grégoire Tinnes');
  await expect(page.locator('.opening .job')).toHaveText('Développeur créatif');
  const opacity = (selector: string): Promise<string> =>
    page
      .locator(selector)
      .first()
      .evaluate((element) => getComputedStyle(element).opacity);
  expect(await opacity('.header')).toBe('1');
  expect(await opacity('.opening .planet-image')).toBe('1');
  expect(await opacity('.opening .cta-text')).toBe('0.8');
  expect(errors).toEqual([]);
});

test('while the opening waits in the dark, the cards leave the network to the planet', async ({ page }) => {
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (document.documentElement.dataset.arrival !== 'playing') return;
      performance.mark('arrival-plays');
      observer.disconnect();
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-arrival'] });
  });
  await page.goto('./');
  // The covers come once the arrival plays, long before the ring.
  const covers = page.locator('.card img');
  await expect(covers).toHaveCount(7);
  for (const cover of await covers.all()) {
    await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  }
  const early = await page.evaluate(() => {
    const plays = performance.getEntriesByName('arrival-plays')[0]?.startTime ?? 0;
    return [...document.querySelectorAll<HTMLImageElement>('.card img')].filter((img) => {
      const file = performance.getEntriesByName(img.currentSrc)[0];
      return !file || file.startTime < plays;
    }).length;
  });
  expect(early).toBe(0);
});

test('at rest, what is out of sight holds still and the call to action is drawn with the scene', async ({ page }) => {
  await openJourney(page);
  await expectAnchor(page, 0);
  await page.mouse.move(200, 200);
  // The ambient motions have started: the light of the call moves on the journey's own frames.
  const light = (): Promise<[string, number]> =>
    page.locator('.cta-line span').evaluate((span) => {
      const [animation] = span.getAnimations();
      return [animation?.playState ?? '', Number(animation?.currentTime)];
    });
  await expect.poll(async () => (await light())[0]).toBe('paused');
  const [, before] = await light();
  await expect.poll(async () => (await light())[1]).toBeGreaterThan(before);
  const writes = await page.evaluate(async () => {
    let count = 0;
    const observer = new MutationObserver((changes) => {
      count += changes.length;
    });
    for (const item of document.querySelectorAll('.journey li'))
      observer.observe(item, { subtree: true, attributes: true, attributeFilter: ['style'] });
    await new Promise((resolve) => setTimeout(resolve, 1000));
    observer.disconnect();
    return count;
  });
  expect(writes).toBe(0);
});

test('a gesture plays the rest of the arrival faster', async ({ page }) => {
  await page.goto('./');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-arrival', 'playing');
  await page.mouse.click(20, 450);
  // Six times faster: what is left of its 4.6 s plays in less than 0.8 s.
  await expect(html).not.toHaveAttribute('data-arrival', /.*/, { timeout: 1500 });
});

test('the arrival leaves out a visit that starts elsewhere than the opening, and ?still=1', async ({ page }) => {
  for (const path of ['./#contact', './?still=1', './#lyrix']) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('data-journey', 'on');
    await expect(page.locator('html')).not.toHaveAttribute('data-arrival', /.*/);
    await expect(page.locator('.night')).toBeHidden();
  }
});

test('before its scripts run, the home shows the opening alone', async ({ page }) => {
  await page.route(/\/_astro\/.*\.js$/, (route) => route.abort());
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('data-journey', 'on');
  await expect(page.locator('.opening h1')).toBeVisible();
  await expect(page.locator('.contact')).toBeHidden();
  await expect(page.locator('.journey')).toBeHidden();
});

test('the live planet takes over its image without a gesture, stays in the ring, and is let go at the contact', async ({
  page,
}) => {
  test.slow();
  const errors = trackErrors(page);
  // Forced live: without a GPU, the measured rate would hand the planet back to its image.
  await openJourney(page, './?planete=live');
  // No gesture: it loads as the journey starts, and lights up live with the arrival.
  await expect(page.locator('html')).toHaveAttribute('data-planet', 'live', { timeout: 60_000 });
  await expect(page.locator('html')).toHaveAttribute('data-planet-settled', 'live');
  await expect(page.locator('.planet-canvas')).toHaveCount(1);
  // The ring keeps it sharp in its middle; the contact leaves it behind, and its canvas goes.
  await page.keyboard.press('ArrowDown');
  await expectAnchor(page, RING);
  await expect(page.locator('html')).toHaveAttribute('data-planet', 'live');
  await page.keyboard.press('End');
  await expectAnchor(page, CONTACT);
  await expect(page.locator('html')).not.toHaveAttribute('data-planet', /.*/);
  await expect(page.locator('.planet-canvas')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the language switch keeps the project the journey has scrolled to', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the arrow keys and the header are the desktop ones');
  await openJourney(page, './#perfmanager');
  await expectAnchor(page, RING);
  const perfmanager = Number(await page.locator('#perfmanager').getAttribute('data-project'));
  await expectFront(page, perfmanager);
  // The address still says #perfmanager: the ring turned on without it.
  await page.keyboard.press('ArrowRight');
  await expectFront(page, perfmanager + 1);
  const slug = await page.locator(`[data-project="${String(perfmanager + 1)}"]`).getAttribute('id');
  await page
    .getByRole('banner')
    .getByRole('link', { name: /English/ })
    .click();
  await expect(page).toHaveURL(new RegExp(`/en/#${String(slug)}$`));
  await expectAnchor(page, RING);
  await expectFront(page, perfmanager + 1);
});

test('the language switch shows the ring at once, never the opening on the way', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the header is the desktop one');
  await openJourney(page, './#projets');
  await expectAnchor(page, RING);
  // Every frame from the click on: the page is held as it was until the new one stands there, then shows the ring.
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { seen: string[] }).seen = seen;
    const tick = (): void => {
      const html = document.documentElement;
      const isHeld = html.matches(':active-view-transition') && html.hasAttribute('data-lang-switch');
      const intro = document.querySelector('.opening .intro');
      const opening = intro ? Number(getComputedStyle(intro).opacity) : 0;
      if (isHeld) seen.push('held');
      else if (opening > 0) seen.push(`${html.lang}: opening at ${String(opening)}`);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  // A slower processor, as a phone's: the new page takes a few frames to land where the old one was.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page
    .getByRole('banner')
    .getByRole('link', { name: /English/ })
    .click();
  await expect(page).toHaveURL(/\/en\/#projects$/);
  await expectAnchor(page, RING);
  await expect(page.locator('html')).not.toHaveAttribute('data-lang-switch');
  // Held for a few frames, then the ring, the opening never.
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  expect(seen).toContain('held');
  expect(seen.filter((frame) => frame !== 'held')).toEqual([]);
});

test('?gl=0 keeps the planet as an image', async ({ page }) => {
  await openJourney(page, './?gl=0');
  await page.mouse.move(200, 200);
  await page.waitForTimeout(1500);
  await expect(page.locator('.planet-canvas')).toHaveCount(0);
  await expect(page.locator('.planet-image')).toHaveCSS('background-image', /planet-/);
});

test('the wheel goes anchor by anchor to the contact, and back; sideways, it turns the ring', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'phones have no wheel');
  await openJourney(page);
  await page.mouse.move(720, 450);
  await page.mouse.wheel(0, 120);
  await expectAnchor(page, RING);
  await expectFront(page, 0);
  await page.mouse.wheel(120, 0);
  await expectFront(page, 1);
  await page.mouse.wheel(0, 120);
  await expectAnchor(page, CONTACT);
  await page.mouse.wheel(0, -120);
  await expectAnchor(page, RING);
  await expectFront(page, 1);
});

test('the view follows a trackpad, and the magnet ends the move: back short of a fifth, else on', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'phones have no trackpad');
  await openJourney(page);
  await page.mouse.move(720, 450);
  await page.evaluate(() => {
    const furthest = { y: 0 };
    Object.assign(window, { furthest });
    window.addEventListener('scroll', () => (furthest.y = Math.max(furthest.y, window.scrollY)));
  });
  const cdp = await page.context().newCDPSession(page);
  /** A trackpad's swipe: steps of a few dozen px, smaller than a mouse's notch. Returns how far the page went. */
  const pad = async (total: number): Promise<number> => {
    for (let moved = 0; moved < Math.abs(total); moved += 40) {
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseWheel',
        x: 720,
        y: 450,
        deltaX: 0,
        deltaY: Math.sign(total) * 40,
      });
    }
    return page.evaluate(() => (window as unknown as { furthest: { y: number } }).furthest.y);
  };
  expect(await pad(120)).toBeGreaterThan(100);
  await page.waitForTimeout(400);
  await expectAnchor(page, 0);
  await pad(480);
  await expectAnchor(page, RING);
});

test('?scroll=0 keeps one gesture, one anchor', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones have no trackpad');
  await openJourney(page, './?scroll=0');
  await page.mouse.move(720, 450);
  await page.mouse.wheel(0, 8);
  await expectAnchor(page, RING);
});

test('a swipe goes anchor by anchor to the contact, and a short touch stays', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the swipe is a phone gesture');
  await openJourney(page);
  for (let anchor = 1; anchor <= CONTACT; anchor += 1) {
    await swipe(page, 640);
    await expectAnchor(page, anchor);
  }
  await swipe(page, -640);
  await expectAnchor(page, RING);
  await swipe(page, 20);
  await page.waitForTimeout(800);
  await expectAnchor(page, RING);
});

for (const way of ['0', '1']) {
  test(`with ?doigt=${way}, a swipe still goes anchor by anchor, there and back, and a short touch stays`, async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'the swipe is a phone gesture');
    const errors = trackErrors(page);
    await openJourney(page, `./?doigt=${way}`);
    for (let anchor = 1; anchor <= CONTACT; anchor += 1) {
      await swipe(page, 400);
      await expectAnchor(page, anchor);
    }
    await swipe(page, -400);
    await expectAnchor(page, RING);
    await swipe(page, 20);
    await page.waitForTimeout(800);
    await expectAnchor(page, RING);
    expect(errors).toEqual([]);
  });
}

test('the journey moves the page itself under the finger: a slow finger reaches further, then comes back', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'the swipe is a phone gesture');
  await openJourney(page, './#projets');
  await expectAnchor(page, RING);
  const from = await page.evaluate(() => window.scrollY);
  // 60 px of finger: more than 60 px of page, short of the magnet's share of the way.
  expect(await swipe(page, 60)).toBeGreaterThan(90);
  await page.waitForTimeout(300);
  await expectAnchor(page, RING);
  expect(await page.evaluate(() => window.scrollY)).toBe(from);
});

test('with ?doigt=0, the page follows a slow finger, and the magnet takes it back short of a fifth of the way', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'the swipe is a phone gesture');
  await openJourney(page, './?doigt=0#projets');
  await expectAnchor(page, RING);
  const from = await page.evaluate(() => window.scrollY);
  // The view went along with the finger, then came back to the ring.
  expect(await swipe(page, 240)).toBeGreaterThan(150);
  await page.waitForTimeout(300);
  await expectAnchor(page, RING);
  expect(await page.evaluate(() => window.scrollY)).toBe(from);
});

test('a swipe across the ring turns it to the next or the previous project, the arrows too', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'the swipe is a phone gesture');
  await openJourney(page, './#projets');
  await expectAnchor(page, RING);
  await expectFront(page, 0);
  await swipe(page, 160, true);
  await expectFront(page, 1);
  await swipe(page, -160, true);
  await expectFront(page, 0);
  await swipe(page, -160, true);
  await expectFront(page, 6);
  // Across, the page stays on the ring.
  await page.waitForTimeout(800);
  await expectAnchor(page, RING);
  await page.getByRole('button', { name: 'Projet suivant' }).tap();
  await expectFront(page, 0);
});

test('a swipe across the ring that drifts up or down turns it, the page holding still', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the swipe is a phone gesture');
  await openJourney(page, './#projets');
  await expectAnchor(page, RING);
  await expectFront(page, 0);
  // Nearly as much up as across: the browser would scroll the page along with the ring.
  expect(await swipe(page, 100, true, 80)).toBe(0);
  await expectFront(page, 1);
  expect(await swipe(page, -100, true, -80)).toBe(0);
  await expectFront(page, 0);
  await page.waitForTimeout(800);
  await expectAnchor(page, RING);
});

test('a flick lands one anchor further, the page never scrolled by the browser', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the swipe is a phone gesture');
  await openJourney(page, './#perfmanager');
  await expectAnchor(page, RING);
  // A short, quick flick: the magnet carries it on, however short, with no fling of the browser's to hold.
  await swipe(page, 120, false, 0, true);
  await expectAnchor(page, CONTACT);
  await expect(page.locator('html')).not.toHaveCSS('overflow-y', 'hidden');
  await page.waitForTimeout(1500);
  await expectAnchor(page, CONTACT);
});

test('with ?doigt=1, a flick lands one anchor further, its fling held while the page glides there', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'the swipe is a phone gesture');
  await openJourney(page, './?doigt=1#perfmanager');
  await expectAnchor(page, RING);
  // A short, quick flick: the magnet carries it on, however short.
  await swipe(page, 300, false, 0, true);
  // What is left of the finger's fling would carry the page past the next anchor once the glide is over.
  await expect(page.locator('html')).toHaveCSS('overflow-y', 'hidden');
  await expectAnchor(page, CONTACT);
  await expect(page.locator('html')).not.toHaveCSS('overflow-y', 'hidden');
  await page.waitForTimeout(1500);
  await expectAnchor(page, CONTACT);
});

test('the keys go anchor by anchor to the contact, and to either end; left and right turn the ring', async ({
  page,
}) => {
  await openJourney(page);
  await page.keyboard.press('ArrowDown');
  await expectAnchor(page, RING);
  await page.keyboard.press('ArrowRight');
  await expectFront(page, 1);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expectFront(page, 6);
  await page.keyboard.press('PageDown');
  await expectAnchor(page, CONTACT);
  await page.keyboard.press('ArrowUp');
  await expectAnchor(page, RING);
  await page.keyboard.press('Home');
  await expectAnchor(page, 0);
  await page.keyboard.press('End');
  await expectAnchor(page, CONTACT);
});

test('a project or contact link lands on its anchor', async ({ page }) => {
  await openJourney(page, './#lyrix');
  const lyrix = page.getByRole('listitem').filter({ hasText: 'Lyrix' });
  const index = Number(await lyrix.getAttribute('data-project'));
  await expectAnchor(page, RING);
  await expectFront(page, index);

  await openJourney(page, './#contact');
  await expectAnchor(page, CONTACT);
  await expect(page.getByRole('link', { name: 'gregoire.tinnes@gmail.com' })).toBeVisible();
});

test('on a computer, the planet in the office’s sky shows its name and leads back to the projects', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'a phone keeps the name on a touch, and stays at the contact');
  // A wide, short screen puts the planet behind the header's bar, which lets the pointer through between its links.
  await page.setViewportSize({ width: 1536, height: 730 });
  await openJourney(page, './?office=layers#contact');
  await expectAnchor(page, CONTACT);
  const planet = page.locator('.office-planet-button');
  await expect(planet).toHaveCSS('pointer-events', 'auto', { timeout: 20_000 });
  await planet.hover();
  await expect(page.locator('.office-planet-label')).toHaveClass(/\bon\b/);
  await expect(page.locator('.office-planet-label')).toHaveText('B 612');
  await planet.click();
  await expectAnchor(page, RING);
});

test('on the way back from the contact, the light in the sky ends on the planet', async ({ page, isMobile }) => {
  // Off the mockup's own format, where the office's frame and the journey's screen do not line up by themselves.
  await page.setViewportSize(isMobile ? { width: 390, height: 664 } : { width: 1536, height: 730 });
  await page.clock.install();
  await openJourney(page, './?office=layers#contact');
  await expect(page.locator('html')).toHaveAttribute('data-office', 'live', { timeout: 20_000 });
  await expectAnchor(page, CONTACT);
  // Frame by frame, whatever the machine's speed.
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.keyboard.press('ArrowUp');
  const gaps: number[] = [];
  for (let i = 0; i < 90; i += 1) {
    await page.clock.runFor(64);
    const frame = await page.evaluate(() => {
      const centre = (selector: string): [number, number] => {
        const box = document.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect();
        return [box.x + box.width / 2, box.y + box.height / 2];
      };
      const [x, y] = centre('.office-breath');
      const [toX, toY] = centre('.planet-image');
      return {
        gap: Math.hypot(x - toX, y - toY),
        isJumping: Number(document.querySelector<HTMLElement>('.office-jump')?.style.opacity) > 0,
        anchor: document.querySelector<HTMLElement>('[data-journey-root]')?.dataset.anchor,
      };
    });
    if (frame.isJumping) gaps.push(frame.gap);
    if (frame.anchor === String(RING)) break;
  }
  expect(gaps.length).toBeGreaterThan(5);
  // The jump shakes the light by up to 2 px.
  expect(Math.max(...gaps)).toBeLessThan(4);
});

test('on the way in to the contact, the light in the sky stays fixed among the stars', async ({ page, isMobile }) => {
  // Off the mockup's own format, where the light starts furthest from its place in the sky.
  await page.setViewportSize(isMobile ? { width: 390, height: 664 } : { width: 1536, height: 730 });
  await page.clock.install();
  await openJourney(page, './?office=layers#projets');
  await expect(page.locator('html')).toHaveAttribute('data-office', 'live', { timeout: 20_000 });
  await expectAnchor(page, RING);
  // Frame by frame, whatever the machine's speed.
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.keyboard.press('ArrowDown');
  const places: [number, number][] = [];
  for (let i = 0; i < 90; i += 1) {
    await page.clock.runFor(64);
    const frame = await page.evaluate(() => {
      const star = document.querySelector<HTMLElement>('.office-star');
      const from = star?.getBoundingClientRect() ?? new DOMRect();
      const light = document.querySelector('.office-breath')?.getBoundingClientRect() ?? new DOMRect();
      return {
        place: [light.x + light.width / 2 - from.x, light.y + light.height / 2 - from.y] as [number, number],
        isShown: Number(star?.parentElement?.style.opacity) > 0,
        anchor: document.querySelector<HTMLElement>('[data-journey-root]')?.dataset.anchor,
      };
    });
    if (frame.isShown) places.push(frame.place);
    if (frame.anchor === String(CONTACT)) break;
  }
  expect(places.length).toBeGreaterThan(10);
  const [endX, endY] = places.at(-1) ?? [0, 0];
  expect(Math.max(...places.map(([x, y]) => Math.hypot(x - endX, y - endY)))).toBeLessThan(1);
});

test('the focus goes from card to card, with its cartel, and Enter opens the case study', async ({ page }) => {
  await openJourney(page);
  const first = page.locator('[data-project="0"]');
  const card = first.getByRole('link');
  // Tab through the header and the opening until the first card.
  for (let i = 0; i < 20 && !(await card.evaluate((node) => node === document.activeElement)); i += 1) {
    await page.keyboard.press('Tab');
  }
  await expect(card).toBeFocused();
  await expectAnchor(page, RING);
  await expectFront(page, 0);
  await expect(first.locator('.cartel')).toBeVisible();

  // The next card turns the ring to the front.
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-project="1"]').getByRole('link')).toBeFocused();
  await expectFront(page, 1);
  await expectAnchor(page, RING);

  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/projets\/[^/]+\/$/);
});

test('the arrows turn the ring, and count the project in front', async ({ page }) => {
  await openJourney(page, './#projets');
  await expectAnchor(page, RING);
  const next = page.getByRole('button', { name: 'Projet suivant' });
  const previous = page.getByRole('button', { name: 'Projet précédent' });
  const count = page.locator('.showcase-count .now');
  await expect(count).toHaveText('01');
  await next.click();
  await expectFront(page, 1);
  await expect(count).toHaveText('02');
  await previous.click();
  await previous.click();
  await expectFront(page, 6);
  await expect(count).toHaveText('07');
});

test('the card in front shows the cursor under the mouse, and a click opens its case study', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'phones have no mouse');
  await openJourney(page, './#lyrix');
  await expectAnchor(page, RING);
  const lyrix = page.locator('#lyrix');
  await expect(lyrix).toHaveClass(/\blit\b/);
  const box = await lyrix.locator('a.card').boundingBox();
  if (!box) throw new Error('the card has no box');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
  await expect(page.locator('[data-cursor]')).toHaveClass(/\bon\b/);
  await page.mouse.down();
  await page.mouse.up();
  await expect(page).toHaveURL(/\/projets\/lyrix\/$/);
});

test('a card beside the one in front shows the cursor with an arrow the way it turns the ring', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'phones have no mouse');
  await openJourney(page, './#lyrix');
  await expectAnchor(page, RING);
  const front = Number(await page.locator('#lyrix').getAttribute('data-project'));
  await expectFront(page, front);
  const count = await page.locator('[data-project]').count();
  const cursor = page.locator('[data-cursor]');
  for (const [index, way] of [
    [(front + 1) % count, 'next'],
    [(front - 1 + count) % count, 'previous'],
  ] as const) {
    const box = await page.locator(`[data-project="${String(index)}"] a.card`).boundingBox();
    if (!box) throw new Error('the card has no box');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
    await expect(cursor).toHaveClass(/\bon\b/);
    await expect(cursor.locator(`span[data-for="${way}"] svg`)).toBeVisible();
    await expect(cursor.locator('span[data-for="see"]')).toBeHidden();
    await page.mouse.move(4, 4, { steps: 2 });
    await expect(cursor).not.toHaveClass(/\bon\b/);
  }
});

test('back from a case study, the arrows keep their styles and still turn the ring', async ({ page, isMobile }) => {
  await openJourney(page, './#lyrix');
  await expectAnchor(page, RING);
  const lyrix = Number(await page.locator('#lyrix').getAttribute('data-project'));
  await expectFront(page, lyrix);
  const card = page.locator('#lyrix a.card');
  if (isMobile) await card.tap();
  else await card.click();
  await expect(page).toHaveURL(/\/projets\/lyrix\/$/);
  // On to the next case study, then back to the projects.
  await page.getByRole('navigation', { name: 'Projet suivant' }).getByRole('link').click();
  await expect(page).not.toHaveURL(/\/projets\/lyrix\/$/);
  await expect(page.locator('[data-case-slug]')).toBeVisible();
  await page.getByRole('link', { name: 'Retour aux projets' }).click();
  await expectAnchor(page, RING);
  const next = page.getByRole('button', { name: 'Projet suivant' });
  // Still laid out at the bottom of the screen, not in the page's flow at its top.
  const box = await next.boundingBox();
  const height = page.viewportSize()?.height ?? 0;
  expect(box?.y ?? 0).toBeGreaterThan(height / 2);
  // Back on the case study it came from, the one after Lyrix; the arrow brings the next one.
  await expectFront(page, (lyrix + 1) % 7);
  await next.click();
  await expectFront(page, (lyrix + 2) % 7);
});

test('a card behind turns to the front at its click, rather than open', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones turn the ring with a swipe');
  await openJourney(page, './#projets');
  await expectAnchor(page, RING);
  const second = page.locator('[data-project="1"] a.card');
  await second.click({ force: true });
  await expectFront(page, 1);
  await expect(page).not.toHaveURL(/\/projets\/[^/]+\/$/);
});

test('with reduced motion, the home stays a still list', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await expect(page.locator('html')).not.toHaveAttribute('data-journey', 'on');
  await expect(page.locator('.scene-canvas')).toHaveCount(0);
  const shot = async (): Promise<Buffer> => page.screenshot();
  await page.waitForTimeout(3000);
  const before = await shot();
  await page.waitForTimeout(1000);
  // Compared as bytes: a diff of two pictures would take minutes to print.
  expect((await shot()).equals(before)).toBe(true);
});

test('?lite=1 keeps the list, for slow machines', async ({ page }) => {
  await page.goto('./?lite=1');
  await expect(page.locator('html')).not.toHaveAttribute('data-journey', 'on');
  await expect(page.getByRole('list', { name: 'Projets' }).getByRole('listitem')).toHaveCount(7);
});

test('a journey kept under 20 frames per second over the projects gives way to the list, on the project shown', async ({
  page,
}) => {
  test.slow();
  // Frames 70 ms apart, as on a browser drawing without its graphics card; `?lite=auto` measures them, as automated
  // browsers are otherwise left out. The scenes are known slow already, so the planet's own measure keeps out of it.
  await page.addInitScript(() => {
    sessionStorage.setItem('portfolio:slow', 'planet,office');
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => raf(() => setTimeout(() => raf(callback), 54));
  });
  await openJourney(page, './?lite=auto#lyrix');
  for (let i = 0; i < 12 && (await page.locator('html').getAttribute('data-journey')) === 'on'; i += 1) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(1500);
  }
  await expect(page.locator('html')).not.toHaveAttribute('data-journey', 'on', { timeout: 20_000 });
  const shown = await page.evaluate(() => sessionStorage.getItem('portfolio:slow'));
  expect(shown).toContain('lite');
  // The list stands where the journey rested, on a project, not at the top of the page.
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(400);
});

// The plan asks for no long task over 50 ms while scrolling. Without a GPU, as on CI, the browser composites in
// software and its own commits take longer than that, whatever the page does: the frame rate is measured on real
// devices with `?mesure=1`. What the page controls is its own work, and the classic cause of slow frames: writing
// styles, then reading the layout back, which forces the browser to lay the page out again in the middle of a
// frame. So the test checks that the journey's frames never force a layout (a gesture's handler may read the scroll
// once), and reports the longest frame.
test('the frames of the journey never force a layout', async ({ page }, testInfo) => {
  test.slow();
  await openJourney(page);
  await page.evaluate(() => {
    // The Long Animation Frames API, not yet in TypeScript's DOM types.
    interface LongFrame extends PerformanceEntry {
      scripts: { invoker: string; forcedStyleAndLayoutDuration: number }[];
    }
    const journeyFrames: { duration: number; forced: number }[] = [];
    Object.assign(window, { journeyFrames });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as LongFrame[]) {
        const forced = entry.scripts
          .filter((script) => script.invoker === 'FrameRequestCallback')
          .reduce((sum, script) => sum + script.forcedStyleAndLayoutDuration, 0);
        journeyFrames.push({ duration: Math.round(entry.duration), forced: Math.round(forced) });
      }
    }).observe({ type: 'long-animation-frame' });
  });
  await page.keyboard.press('ArrowDown');
  await expectAnchor(page, RING);
  for (let project = 1; project < 4; project += 1) {
    await page.keyboard.press('ArrowRight');
    await expectFront(page, project);
  }
  await page.keyboard.press('ArrowDown');
  await expectAnchor(page, CONTACT);
  const frames = await page.evaluate(
    () => (window as unknown as { journeyFrames: { duration: number; forced: number }[] }).journeyFrames,
  );
  testInfo.annotations.push({
    type: 'longest frame',
    description: `${String(Math.max(0, ...frames.map((frame) => frame.duration)))} ms`,
  });
  expect(frames.filter((frame) => frame.forced > 0)).toEqual([]);
});

test('?mesure=1 plays the journey and gives its frame rates', async ({ page, isMobile }) => {
  test.skip(isMobile, 'one run is enough to check the tool');
  test.setTimeout(120_000);
  await page.goto('./?mesure=1');
  const result = page.getByRole('status').filter({ hasText: '"phases"' });
  await expect(result).toBeVisible({ timeout: 100_000 });
  const text = (await result.textContent()) ?? '';
  for (const phase of ['ouverture', 'projets', 'repos', 'fin']) expect(text).toContain(`"${phase}"`);
  await expectAnchor(page, CONTACT);
});

test('?mesure=visite goes through a case study and back to the screen, and lists the waits', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('./?mesure=visite');
  const result = page.getByRole('status').filter({ hasText: '"pages"' });
  await expect(result).toBeVisible({ timeout: 220_000 });
  const text = (await result.textContent()) ?? '';
  for (const step of ['ouverture', 'anneau', 'plongée', 'suivant 1', 'suivant 2', 'retour', 'contact'])
    expect(text).toContain(`"${step}"`);
  // Each page of the screen is a step of its own.
  expect(text.match(/"écran [^"]+": \{/g)).toHaveLength(4);
  const report = JSON.parse(text.replace(/^Copier/, '')) as { pages: { to: string }[]; screenPages: unknown[] };
  expect(report.pages.map(({ to }) => to)).toHaveLength(4);
  expect(report.pages.at(-1)?.to).toMatch(/\/$/);
  expect(report.screenPages).toHaveLength(4);
  await expectAnchor(page, CONTACT);
});

/** How many times a performance mark was set on the page. */
function marks(page: Page, name: string): Promise<number> {
  return page.evaluate((mark) => performance.getEntriesByName(mark, 'mark').length, name);
}

/** How many of the scenes' shader programs were linked or compiled so far, by their measures. */
function linked(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      performance.getEntriesByType('measure').filter((e) => /^(planet|office):(link|shader|compile)/.test(e.name))
        .length,
  );
}

/** Opens the case study in front on the ring, then comes back to the ring. */
async function throughCaseStudy(page: Page): Promise<void> {
  // The page draws in software here: the dive takes its time.
  await page.locator('#lyrix a.card').click({ force: true });
  await expect(page).toHaveURL(/projets\/lyrix\/$/, { timeout: 30_000 });
  await page.getByRole('link', { name: 'Retour aux projets' }).click({ timeout: 30_000 });
  await expectAnchor(page, RING);
}

// The two scenes are kept apart in these two tests. Without a GPU, each frame of the live planet takes about a second
// to draw, and the office, which prepares one step a frame, needed over a minute with the planet on screen: two such
// tests side by side on CI's shared machines ran past any reasonable wait.
test('back from a case study, the live planet comes back at once, without being prepared again', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'one run is enough: the scenes are kept the same way on phones');
  test.slow();
  // The office over its layers: nothing of it to link.
  await page.goto('./?planete=live&office=layers&lite=0#lyrix');
  await expectAnchor(page, RING);
  await expect.poll(() => marks(page, 'journey:planet-ready'), { timeout: 60_000 }).toBe(1);
  const before = await linked(page);
  expect(before).toBeGreaterThan(0);

  await throughCaseStudy(page);
  // Kept scenes are handed back on the next frame, and a frame takes about a second here: 30 s is room, not delay.
  await expect.poll(() => marks(page, 'journey:planet-ready'), { timeout: 30_000 }).toBe(2);
  // Nothing compiled or linked again.
  expect(await linked(page)).toBe(before);
  await expect(page.locator('html')).toHaveAttribute('data-planet', 'live');
});

test('back from a case study, the live office comes back at once, without being prepared again', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'one run is enough: the scenes are kept the same way on phones');
  test.slow();
  // The planet already found too slow keeps its image: the office gets ready between light frames.
  await page.addInitScript(() => {
    sessionStorage.setItem('portfolio:slow', 'planet');
  });
  // The card in front would play its loop, decoded in software on the CI's machines, next to a software WebGL: the two
  // share too few cores, and the office then misses the minute it is given. The loops are not what this test checks.
  await page.route('**/videos/cards/**', (route) => route.abort());
  await page.goto('./?office=live&lite=0#lyrix');
  await expectAnchor(page, RING);
  await expect.poll(() => marks(page, 'journey:office-ready'), { timeout: 60_000 }).toBe(1);
  const before = await linked(page);
  expect(before).toBeGreaterThan(0);

  await throughCaseStudy(page);
  await expect.poll(() => marks(page, 'journey:office-ready'), { timeout: 30_000 }).toBe(2);
  // Nothing compiled or linked again.
  expect(await linked(page)).toBe(before);
  await expect(page.locator('html')).toHaveAttribute('data-office', 'live');
  await expect(page.locator('html')).toHaveAttribute('data-office-scene', 'live');
});

test('back from a case study, the ring sky and the stars come back without a new WebGL context or program', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'one run is enough: the scenes are kept the same way on phones');
  test.slow();
  // Every WebGL 2 context made and every program linked, whoever makes them.
  await page.addInitScript(() => {
    const counts = { contexts: 0, links: 0 };
    Object.assign(window, { glCounts: counts });
    // eslint-disable-next-line @typescript-eslint/unbound-method -- called back on its own canvas
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      if (args[0] === 'webgl2') counts.contexts += 1;
      return (getContext as (...a: unknown[]) => unknown).apply(this, args);
    } as typeof getContext;
    // eslint-disable-next-line @typescript-eslint/unbound-method -- called back on its own context
    const link = WebGL2RenderingContext.prototype.linkProgram;
    WebGL2RenderingContext.prototype.linkProgram = function (this: WebGL2RenderingContext, program: WebGLProgram) {
      counts.links += 1;
      link.call(this, program);
    };
  });
  const counts = (): Promise<{ contexts: number; links: number }> =>
    page.evaluate(() => (window as unknown as { glCounts: { contexts: number; links: number } }).glCounts);
  // The office over its layers and the planet as its image: the sky and the stars alone draw in WebGL.
  await page.goto('./?office=layers&lite=0#lyrix');
  await expectAnchor(page, RING);
  await expect(page.locator('html')).toHaveAttribute('data-sky', 'webgl');
  await expect(page.locator('html')).toHaveAttribute('data-stars', 'webgl', { timeout: 30_000 });
  // The first frame with the stars has linked their program.
  await page.waitForTimeout(1500);
  const before = await counts();
  expect(before.links).toBeGreaterThan(0);

  await throughCaseStudy(page);
  await expect.poll(() => marks(page, 'keep:take-sky'), { timeout: 30_000 }).toBe(1);
  await expect.poll(() => marks(page, 'keep:take-renderer'), { timeout: 30_000 }).toBe(1);
  await expect(page.locator('html')).toHaveAttribute('data-stars', 'webgl');
  await page.waitForTimeout(1500);
  // No context made, no program linked, on the case study or on the way back.
  expect(await counts()).toEqual(before);
  await expect(page.locator('html')).toHaveAttribute('data-sky', 'webgl');
});

test('nothing of the office loads while the opening plays its arrival', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await openJourney(page);
  await expectAnchor(page, 0);
  await page.mouse.move(200, 200);
  await page.waitForTimeout(1500);
  expect(requests.filter((url) => url.includes('/images/office/'))).toEqual([]);
});

test('?office=layers arrives at the seat over the layers, and logs no error', async ({ page }) => {
  const errors = trackErrors(page);
  await openJourney(page, './?office=layers#contact');
  await expectAnchor(page, CONTACT);
  await expect(page.locator('html')).toHaveAttribute('data-office', 'live', { timeout: 20_000 });
  await expect(page.locator('.office-layers .office-layer-image')).toHaveCount(3);
  await expect(page.locator('.office-canvas')).toHaveCount(0);
  await expect(page.locator('.office-screen')).toBeVisible();
  await expect(page.getByRole('link', { name: 'gregoire.tinnes@gmail.com' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('?gl=0 shows the office over its layers', async ({ page }) => {
  await openJourney(page, './?gl=0#contact');
  await expectAnchor(page, CONTACT);
  await expect(page.locator('.office-layers .office-layer-image')).toHaveCount(3, { timeout: 20_000 });
  await expect(page.locator('.office-canvas')).toHaveCount(0);
});

test('a phone arrives over the layers of the office, without loading the live scene', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a computer keeps the live office, which follows the mouse');
  const errors = trackErrors(page);
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  // Without `?office`: a phone's office is its layers from the start (main spec §6.5, 24 November 2026).
  await openJourney(page, './#contact');
  await expectAnchor(page, CONTACT);
  await expect(page.locator('html')).toHaveAttribute('data-office-scene', 'layers', { timeout: 20_000 });
  await expect(page.locator('.office-layers .office-layer-image')).toHaveCount(3);
  await expect(page.locator('.office-canvas')).toHaveCount(0);
  // Neither the live scene's code, nor the town's worker, nor the planet's model for the rose.
  expect(requests.filter((url) => /\/warmup\.[\w-]+\.js$|town\.worker|\/models\//.test(url))).toEqual([]);
  expect(errors).toEqual([]);
});

test('the address bar coming and going leaves the contact at the end of its arrival', async ({ page }) => {
  await openJourney(page, './?office=layers#contact');
  await expectAnchor(page, CONTACT);
  const size = page.viewportSize() ?? { width: 0, height: 0 };
  // A taller screen, as when the bar hides, then a shorter one: the page still scrolls to the arrival's end.
  for (const height of [size.height + 80, size.height - 60]) {
    await page.setViewportSize({ width: size.width, height });
    await page.waitForTimeout(500);
    await page.evaluate(() => {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    });
    await expectAnchor(page, CONTACT);
  }
});

test('a page left a little off the ring when the bar hides goes back onto it', async ({ page }) => {
  await openJourney(page, './#lyrix');
  await expectAnchor(page, RING);
  // A phone's browser may keep the scroll where it was while the anchors move: the page rests a little above the ring.
  await page.evaluate(() => {
    document.documentElement.style.scrollSnapType = 'none';
    const ring = document.querySelectorAll<HTMLElement>('.journey-anchor')[1]?.offsetTop ?? 0;
    window.scrollTo({ top: ring - 60, behavior: 'instant' });
  });
  const size = page.viewportSize() ?? { width: 0, height: 0 };
  await page.setViewportSize({ width: size.width, height: size.height + 80 });
  await expectAnchor(page, RING, 5000);
});

test('the page keeps room under the contact, for a bar that hides before the journey hears of it', async ({ page }) => {
  await openJourney(page, './?office=layers#contact');
  await expectAnchor(page, CONTACT);
  // Firefox on Android hides its bar while the finger scrolls down, then shows it again at the bottom: the screen
  // grows before the journey resizes the track. The contact must stay within reach meanwhile, or the snapping would
  // send the page back to the last project.
  const room = await page.evaluate(() => {
    const anchors = [...document.querySelectorAll<HTMLElement>('.journey-anchor')];
    const contact = anchors.at(-1)?.offsetTop ?? 0;
    return document.documentElement.scrollHeight - window.innerHeight - contact;
  });
  expect(room).toBeGreaterThanOrEqual(150);
});

test('?office=live arrives at the seat in the live office, and logs no error', async ({ page }) => {
  test.slow();
  const errors = trackErrors(page);
  // Forced live: without a GPU, the office would go to its layers.
  await openJourney(page, './?office=live#contact');
  await expectAnchor(page, CONTACT);
  await expect(page.locator('html')).toHaveAttribute('data-office', 'live', { timeout: 90_000 });
  await expect(page.locator('.office-canvas')).toHaveCount(1);
  await expect(page.locator('.office-layers')).toHaveCount(0);
  await expect(page.locator('.office-screen')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the arrival waits a few seconds at most for the live office, a comet going round the ring', async ({ page }) => {
  test.slow();
  const errors = trackErrors(page);
  // Forced live, the office takes far longer than that to get ready without a GPU: the wait runs to its end.
  await openJourney(page, './?office=live&pause=1');
  const home = page.locator('[data-journey-root]');
  await page.keyboard.press('End');
  await expect(home).toHaveAttribute('data-loading', 'arrival', { timeout: 20_000 });
  await expect(page.locator('.comet')).toHaveCount(1);
  const held = Date.now();
  await expect(home).not.toHaveAttribute('data-loading', { timeout: 10_000 });
  expect(Date.now() - held).toBeLessThan(4500);
  // The comet fades out where it is, then leaves the page.
  await expect(page.locator('.comet')).toHaveCount(0, { timeout: 5000 });
  // The live office goes on getting ready without a GPU, every frame of the arrival drawn in software: on CI's shared
  // machines, the 3.5 s of the arrival may take far longer.
  await expectAnchor(page, CONTACT, 45_000);
  await expect(page.locator('html')).toHaveAttribute('data-office-arrival', /.+/);
  expect(errors).toEqual([]);
});

test('the arrival waits for the office from the ring too, whose anchor is rounded to a whole pixel', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the anchor's rounding is set by the screen's height");
  test.slow();
  // 1.625 screens of 900 px are 1462.5 px: the ring's anchor, 1463 px, lies a hair past the ring itself.
  await page.setViewportSize({ width: 1440, height: 900 });
  // Nothing to play the arrival yet: the office's layers never come.
  await page.route('**/images/office/layers/**', () => undefined);
  await openJourney(page, './?pause=1#projets');
  await expectAnchor(page, RING);
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[data-journey-root]')).toHaveAttribute('data-loading', 'arrival', { timeout: 20_000 });
});

test('an office ready after the visitor reached the contact is prepared out of sight', async ({ page }) => {
  test.slow();
  let release = (): void => undefined;
  const isReleased = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/images/office/layers/**', async (route) => {
    await isReleased;
    await route.continue();
  });
  await openJourney(page, './#contact');
  await expectAnchor(page, CONTACT);
  // The draws made ahead go through the arrival, whose screen fills the view: none may show.
  await page.evaluate(() => {
    const root = document.documentElement;
    const look = (): void => {
      for (const view of document.querySelectorAll<HTMLElement>('.office-live')) {
        root.dataset.officeSeen = 'true';
        const screen = view.querySelector('.office-screen');
        if (!screen) continue;
        const isShown = [view, screen].every((element) => getComputedStyle(element).opacity !== '0');
        if (isShown && screen.getBoundingClientRect().width > 1.5 * window.innerWidth)
          root.dataset.officeFilled = 'true';
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  release();
  await expect(page.locator('html')).toHaveAttribute('data-office', 'live', { timeout: 60_000 });
  await expect(page.locator('html')).toHaveAttribute('data-office-seen', 'true');
  await expect(page.locator('html')).not.toHaveAttribute('data-office-filled');
  await expect(page.locator('.office-live')).toHaveCSS('opacity', '1');
});

test('once the device is found too slow, the visit goes on in the light version', async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('portfolio:slow', 'planet,lite');
  });
  await page.goto('./');
  await expect(page.locator('html')).not.toHaveAttribute('data-journey', 'on');
  await expect(page.getByRole('list', { name: 'Projets' }).getByRole('listitem')).toHaveCount(7);
});

test('on a short phone, the text of the card in front stays above the arrows', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the ring fits a phone');
  await page.setViewportSize({ width: 375, height: 667 });
  await openJourney(page, './#projets');
  await expectAnchor(page, RING);
  const next = page.getByRole('button', { name: 'Projet suivant' });
  for (let project = 0; project < 7; project += 1) {
    await expectFront(page, project);
    // The card in front floats a few px: the room kept is larger.
    const gaps = await page.evaluate(() => {
      const cartel = document.querySelector('.project.lit .cartel')?.getBoundingClientRect();
      const arrows = document.querySelector('.showcase-arrows')?.getBoundingClientRect();
      if (!cartel || !arrows) return null;
      return { arrows: arrows.top - cartel.bottom };
    });
    expect(gaps).not.toBeNull();
    expect(gaps?.arrows).toBeGreaterThan(0);
    await next.click();
  }
});

test('the text of the card in front is drawn over the card and its shadow', async ({ page }) => {
  await openJourney(page, './#projets');
  await expectAnchor(page, RING);
  await expectFront(page, 0);
  const depths = await page.evaluate(() => {
    const cartel = document.querySelector('.project.lit .cartel');
    const place = document.querySelector('.project.lit .place');
    if (!cartel || !place) return null;
    return {
      cartel: Number.parseFloat(getComputedStyle(cartel).translate.split(' ')[2] ?? '0'),
      card: new DOMMatrix(getComputedStyle(place).transform).m43,
    };
  });
  expect(depths).not.toBeNull();
  // The card comes 24 px closer under the mouse, its shadow with it.
  expect((depths?.cartel ?? 0) - (depths?.card ?? 0)).toBeGreaterThan(24);
});

test("on a phone, the front card's text keeps its width, so its lines, as the scroll leaves the ring", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'the cartel is as wide as the card on a phone');
  await openJourney(page, './#projets');
  await expectAnchor(page, RING);
  const widths = new Set<string>();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: 700 }] });
  for (let step = 1; step <= 30; step += 1) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 195, y: 700 - step * 16 }] });
    await page.waitForTimeout(30);
    const width = await page.evaluate(() => {
      const cartel = document.querySelector<HTMLElement>('.project.lit .cartel');
      return cartel && Number(getComputedStyle(cartel).opacity) > 0.02
        ? cartel.style.getPropertyValue('--cartel-width')
        : '';
    });
    if (width) widths.add(width);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  expect(widths.size).toBe(1);
});

test('a tap that slides a px or two on the card in front still opens its case study, once', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'a finger');
  await openJourney(page, './#projets');
  await expectAnchor(page, RING);
  const card = page.locator('[data-project].lit a.card');
  await expect(card).toBeVisible();
  const href = (await card.getAttribute('href')) ?? '';
  const box = await card.boundingBox();
  if (!box) throw new Error('no card in front');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  // Counts the clicks the card gets: the journey's own, for a tap whose slide it held back, and never the browser's too.
  await page.evaluate(() => {
    const clicks = { count: 0 };
    (window as unknown as { clicks: typeof clicks }).clicks = clicks;
    document.addEventListener(
      'click',
      (event) => {
        if (event.target instanceof Element && event.target.closest('a.card')) clicks.count += 1;
      },
      true,
    );
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 1, y: y + 2 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as unknown as { clicks: { count: number } }).clicks.count)).toBe(1);
  await expect(page).toHaveURL(new RegExp(`${href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), { timeout: 10_000 });
});
