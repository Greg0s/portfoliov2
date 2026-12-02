// Obaine storyboard: deterministic, frame by frame, from Obaine's own front (Vue), its API answered in the browser
// (mock-obaine.cjs: the 8 athletes of the code, first names only, no texts: Grégoire's choice of 30 November 2026).
// Desktop: the home page, its three pillars, "Voir les athlètes", an athlete chosen, another, then the logo back home.
// Phone: the athletes' page, swiped and tapped twice.
// Usage: OBAINE_APP=<obaine-app folder> node record-obaine.cjs   (with `npx vite --port 8001` running in that folder)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { mock } = require('./mock-obaine.cjs');
const FPS = 60, DT = 1000 / FPS;
const BASE = 'http://localhost:8001';
const APP = process.env.OBAINE_APP;
const OUT = path.join(__dirname, 'frames-obaine');
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const D_DUR = 10.9, P_DUR = 3.0;

// The hero is an animated GIF, which no frozen clock holds: its first image replaces it, still.
const GIF = path.join(OUT, 'gif');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(GIF, { recursive: true });
execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(APP, 'src/assets/gif/home-hero-desktop.gif'), '-frames:v', '1', path.join(GIF, 'desk-0.png')]);

const target = {
  tab: (p, name) => p.locator('.swiper-pagination-bullet', { hasText: name }).first(),
  seeAthletes: (p) => p.locator('.swiper-slide-active a.btn--primary', { hasText: 'Voir les athlètes' }).first(),
  card: (p, i) => p.locator('.slider__item').nth(i),
  logo: (p) => p.locator('a.logo-box'),
};
// Desktop script: times in seconds of the desktop's own recording
const D = [
  { t: 2.4, move: (p) => target.tab(p, 'Espace de partage'), dur: 0.6 }, { t: 3.1, click: true },
  { t: 3.9, move: (p) => target.tab(p, 'Calendrier des temps forts'), dur: 0.5 }, { t: 4.5, click: true },
  { t: 5.2, move: target.seeAthletes, dur: 0.6 }, { t: 5.9, click: true, settle: 1100, header: true },
  { t: 6.4, move: (p) => target.card(p, 2), dur: 0.6 }, { t: 7.1, click: true },
  { t: 7.7, move: (p) => target.card(p, 1), dur: 0.5 }, { t: 8.3, click: true },
  { t: 8.8, move: target.logo, dur: 0.6 }, { t: 9.5, click: true, settle: 600 },
];
const REST = { x: 1250, y: 980 };

async function freeze(p) {
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Animation.enable');
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 });
}
async function step(p) {
  await p.clock.runFor(DT);
  await p.evaluate((dt) => { for (const a of document.getAnimations()) if (a.playState === 'running' || a.playState === 'paused') a.currentTime = (a.currentTime ?? 0) + dt; }, DT);
}
/** What the recording can't show, put right on every frame: the video players (YouTube, unreachable) become the athlete's
 * portrait under a play button, and the greeting loses the space its empty surname leaves. */
async function tidy(p) {
  await p.evaluate(() => {
    const portrait = document.querySelector('.slider__item--active img')?.getAttribute('src') ?? '/portrait/visuals-angekunzli-portrait.jpg';
    for (const f of document.querySelectorAll('iframe')) {
      f.style.visibility = 'hidden';
      let poster = f.parentElement.querySelector('.__poster');
      if (!poster) {
        poster = document.createElement('div'); poster.className = '__poster';
        poster.innerHTML = '<svg viewBox="0 0 68 48" width="68" height="48"><path d="M66.5 7.7c-.8-2.9-2.5-5.4-5.4-6.2C55.8.1 34 0 34 0S12.2.1 6.9 1.6C4 2.4 2.3 4.8 1.5 7.7.1 13 0 24 0 24s.1 11 1.5 16.3c.8 2.9 2.5 5.4 5.4 6.2C12.2 47.9 34 48 34 48s21.8-.1 27.1-1.5c2.9-.8 4.6-3.3 5.4-6.2C67.9 35 68 24 68 24s-.1-11-1.5-16.3z" fill="#f00"/><path d="M45 24 27 14v20" fill="#fff"/></svg>';
        Object.assign(poster.style, { position: 'absolute', display: 'grid', placeItems: 'center', borderRadius: '12px', backgroundSize: 'cover', backgroundPosition: '50% 30%', boxShadow: 'inset 0 0 0 999px rgb(0 0 0 / 28%)' });
        f.parentElement.style.position ||= 'relative';
        f.parentElement.append(poster);
      }
      Object.assign(poster.style, { left: f.offsetLeft + 'px', top: f.offsetTop + 'px', width: f.offsetWidth + 'px', height: f.offsetHeight + 'px', backgroundImage: `url("${portrait}")` });
    }
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode()); ) if (/m'appelle .* \.\s*$/.test(n.data)) n.data = n.data.replace(/ \.(\s*)$/, '.$1');
  });
}
async function cursorEl(p, size) {
  await p.evaluate((size) => {
    const c = document.createElement('div'); c.id = '__cursor';
    c.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 26 26"><path d="M5 3 L5 21 L10 16.5 L13.5 23.5 L16.5 22 L13 15 L19.5 15 Z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
    Object.assign(c.style, { position: 'fixed', left: '0', top: '0', zIndex: 99999, pointerEvents: 'none', filter: 'drop-shadow(0 2px 3px rgb(0 0 0 / 45%))', transformOrigin: '5px 3px', opacity: '0' });
    document.documentElement.append(c);
  }, size);
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-proxy-server'] });
  // ---- desktop
  const desk = await (await b.newContext({ viewport: { width: 1440, height: 1121 }, deviceScaleFactor: 1.5 })).newPage();
  await mock(desk);
  await desk.route('**/__gif/*', (r) => r.fulfill({ path: path.join(GIF, path.basename(new URL(r.request().url()).pathname)) }));
  await desk.addInitScript(() => {
    const s = document.createElement('style'); s.textContent = 'section.hero { background-image: url(/__gif/desk-0.png) !important; } html { scroll-behavior: auto !important; }';
    document.addEventListener('DOMContentLoaded', () => document.head.append(s));
  });
  await desk.clock.install();
  await desk.goto(BASE + '/', { waitUntil: 'networkidle' });
  await desk.clock.runFor(2000); await desk.waitForTimeout(800);
  await cursorEl(desk, 26);
  await freeze(desk);
  let cur = { ...REST }, move = null, press = 0;
  const dq = [...D];
  for (let f = 0; f < Math.round(D_DUR * FPS); f++) {
    const t = f / FPS;
    while (dq.length && dq[0].t <= t) {
      const e = dq.shift();
      if (e.move) { const r = await e.move(desk).boundingBox(); move = { from: { ...cur }, to: { x: r.x + Math.min(r.width / 2, 90), y: r.y + r.height / 2 }, t0: t, dur: e.dur }; }
      else if (e.click) {
        press = t; await desk.mouse.click(cur.x, cur.y); await desk.waitForTimeout(500);
        if (e.settle) { await desk.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {}); await desk.clock.runFor(e.settle); await desk.waitForTimeout(800); await desk.clock.runFor(400); await desk.waitForTimeout(400); }
        // The header hides while the home page scrolls down and comes back only on a scroll up, which the athletes' page,
        // opened at its top, never gets: it comes back as if the visitor had.
        if (e.header) await desk.evaluate(() => document.body.classList.replace('scroll-down', 'scroll-up'));
      }
    }
    if (move) { const k = ease((t - move.t0) / move.dur); cur = { x: move.from.x + (move.to.x - move.from.x) * k, y: move.from.y + (move.to.y - move.from.y) * k }; if (k >= 1) move = null; await desk.mouse.move(cur.x, cur.y); }
    // the home page scrolls down to its pillars; back home, the cursor goes back to rest and fades out
    if (t < 2.3) await desk.evaluate((y) => window.scrollTo(0, y), ease((t - 1.0) / 1.2) * 650);
    let co = Math.min(1, Math.max(0, (t - 1.9) / 0.3));
    if (t >= 9.7) { const k = ease((t - 9.7) / 0.6); co = 1 - k; cur = { x: cur.x + (REST.x - cur.x) * k * 0.2, y: cur.y + (REST.y - cur.y) * k * 0.2 }; }
    const s = press && t - press < 0.25 ? 1 - 0.15 * Math.sin(Math.PI * (t - press) / 0.25) : 1;
    await desk.evaluate(([x, y, s, co]) => { const c = document.getElementById('__cursor'); c.style.transform = `translate(${x - 5}px, ${y - 3}px) scale(${s})`; c.style.opacity = String(co); }, [cur.x, cur.y, s, co]);
    await tidy(desk);
    await step(desk);
    await desk.screenshot({ path: `${OUT}/d_${String(f).padStart(4, '0')}.png` });
    if (f % 60 === 0) console.log('desk', f, desk.url());
  }
  // ---- phone
  const phone = await (await b.newContext({ viewport: { width: 376, height: 822 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })).newPage();
  await mock(phone);
  await phone.clock.install();
  await phone.goto(BASE + '/all-athletes', { waitUntil: 'networkidle' });
  await phone.clock.runFor(1500); await phone.waitForTimeout(1000); await phone.clock.runFor(500); await phone.waitForTimeout(500);
  await phone.evaluate(() => {
    const r = document.createElement('div'); r.id = '__tap';
    Object.assign(r.style, { position: 'fixed', zIndex: 99999, width: '44px', height: '44px', margin: '-22px 0 0 -22px', borderRadius: '50%', background: 'rgb(255 255 255 / 55%)', boxShadow: '0 0 0 2px rgb(0 0 0 / 15%)', pointerEvents: 'none', opacity: '0' });
    document.documentElement.append(r);
  });
  await freeze(phone);
  const P = [{ t: 0.5, next: true }, { t: 1.0, tap: true }, { t: 1.7, next: true }, { t: 2.2, tap: true }];
  const pq = [...P]; let tap = -9, tapAt = { x: 188, y: 260 };
  for (let f = 0; f < Math.round(P_DUR * FPS); f++) {
    const t = f / FPS;
    while (pq.length && pq[0].t <= t) {
      const e = pq.shift();
      if (e.next) await phone.evaluate(() => document.querySelector('.slider').swiper.slideNext(450));
      else { const r = await phone.locator('.swiper-slide-active').boundingBox(); tapAt = { x: r.x + r.width / 2, y: r.y + r.height / 2 }; tap = t; await phone.mouse.click(tapAt.x, tapAt.y); await phone.waitForTimeout(500); }
    }
    const k = (t - tap) / 0.45;
    await phone.evaluate(([x, y, k]) => { const r = document.getElementById('__tap'); r.style.left = x + 'px'; r.style.top = y + 'px'; r.style.opacity = k >= 0 && k < 1 ? String(1 - k) : '0'; r.style.transform = `scale(${0.6 + 0.6 * Math.max(0, k)})`; }, [tapAt.x, tapAt.y, k]);
    await tidy(phone);
    await step(phone);
    await phone.screenshot({ path: `${OUT}/m_${String(f).padStart(4, '0')}.png` });
  }
  await b.close();
})();
