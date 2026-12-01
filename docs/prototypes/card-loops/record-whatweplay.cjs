// What we play? storyboard, from its repository's own script (docs/portfolio-preview.md, 1 December 2026), recorded
// frame by frame from its built site (`BUILD_DAY=2026-11-30 pnpm run build && pnpm run preview`, port 4173).
// Computer: the keypad (2, 6, 3), « Pick for us » and the drawn game; off camera, the drawer closes; then the glasses
// switch to 2D, « music » in the search, the glasses back to 3D and the logo back to the start. Phone: its own draw on the 3 players' page.
// Usage: node record-whatweplay.cjs   (frames into frames-whatweplay/)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const FPS = 60, DT = 1000 / FPS;
const BASE = process.env.WWP_URL || 'http://localhost:4173';
const OUT = path.join(__dirname, 'frames-whatweplay');
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

// Same draw on every take (mulberry32, the repository's snippet), dark mode, the 3D Mac, no install invitation
function setup(seed) {
  let a = seed >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  localStorage.setItem('what-we-play:theme', 'dark');
  localStorage.setItem('what-we-play:relief', '3d');
  localStorage.setItem('what-we-play:install', JSON.stringify({ installed: true }));
}
async function open(b, opts, url, seed) {
  const ctx = await b.newContext({ locale: 'en-US', colorScheme: 'dark', serviceWorkers: 'block', ...opts });
  await ctx.route('https://umami-y1mc.vercel.app/**', (r) => r.abort());
  await ctx.addInitScript(setup, seed);
  const p = await ctx.newPage();
  await p.clock.install();
  await p.goto(BASE + url, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  // the load animation (~1.1 s) and its 1.5 s timer, before the first frame
  for (let i = 0; i < 4; i++) { await p.clock.runFor(500); await p.waitForTimeout(150); }
  await p.waitForLoadState('networkidle');
  return p;
}
async function freeze(p) {
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Animation.enable');
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 });
}
async function step(p, dt = DT) {
  await p.clock.runFor(dt);
  await p.evaluate((dt) => { for (const a of document.getAnimations()) if (a.playState === 'running' || a.playState === 'paused') a.currentTime = (a.currentTime ?? 0) + dt; }, dt);
}
async function cursorEl(p) {
  await p.evaluate(() => {
    const c = document.createElement('div'); c.id = '__cursor';
    c.innerHTML = '<svg width="26" height="26" viewBox="0 0 26 26"><path d="M5 3 L5 21 L10 16.5 L13.5 23.5 L16.5 22 L13 15 L19.5 15 Z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    Object.assign(c.style, { position: 'fixed', left: '0', top: '0', zIndex: 99999, pointerEvents: 'none', filter: 'drop-shadow(0 2px 3px rgb(0 0 0 / 45%))', transformOrigin: '5px 3px', opacity: '0' });
    document.documentElement.append(c);
  });
}

const key = (n) => (p) => p.locator('.deck .pad-key', { hasText: new RegExp(`^${n}$`) }).first();
const REST = { x: 1180, y: 760 };
// The computer's two parts, in seconds of each part. Part 1 ends on the drawn game; part 2 starts on the page without
// its drawer (closed off camera, while the phone is on screen).
const PART1 = { dur: 5.6, script: [
  { t: 0.5, move: key(2), dur: 0.45 }, { t: 1.0, click: true },
  { t: 1.3, move: key(6), dur: 0.4 }, { t: 1.8, click: true },
  { t: 2.1, move: key(3), dur: 0.4 }, { t: 2.6, click: true },
  { t: 3.0, move: (p) => p.locator('.ret-enter'), dur: 0.5 }, { t: 3.6, click: true },
] };
const glasses = (p) => p.locator('.sw-specs');
const PART2 = { dur: 5.6, fade: 5.0, script: [
  { t: 0.0, move: glasses, dur: 0.5 }, { t: 0.6, click: true },
  { t: 1.4, move: (p) => p.locator('.search input'), dur: 0.5 }, { t: 1.95, click: true },
  ...[...'music'].map((ch, i) => ({ t: 2.2 + i * 0.08, type: ch })),
  { t: 2.9, move: glasses, dur: 0.5 }, { t: 3.5, click: true },
  { t: 4.05, move: (p) => p.locator('.brand'), dur: 0.5 }, { t: 4.65, click: true },
] };

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-proxy-server'] });
  // ---- computer
  const desk = await open(b, { viewport: { width: 1440, height: 1121 }, deviceScaleFactor: 1.5 }, '/', 1);
  await cursorEl(desk);
  await freeze(desk);
  let cur = { ...REST }, move = null, press = -9, n = 0;
  async function part({ dur, script, fade }, first) {
    const q = [...script];
    for (let f = 0; f < Math.round(dur * FPS); f++, n++) {
      const t = f / FPS;
      while (q.length && q[0].t <= t) {
        const e = q.shift();
        if (e.move) { const r = await e.move(desk).boundingBox(); move = { from: { ...cur }, to: { x: r.x + Math.min(r.width / 2, 60), y: r.y + r.height / 2 }, t0: t, dur: e.dur }; }
        else if (e.click) { press = t; await desk.mouse.click(cur.x, cur.y); }
        else if (e.type) await desk.keyboard.type(e.type);
      }
      if (move) { const k = ease((t - move.t0) / move.dur); cur = { x: move.from.x + (move.to.x - move.from.x) * k, y: move.from.y + (move.to.y - move.from.y) * k }; if (k >= 1) move = null; }
      // the cursor: in from its rest at the start, back to it and out at the end (the loop's seam)
      let co = 1;
      if (first) co = Math.min(1, Math.max(0, (t - 0.15) / 0.3));
      else if (t >= fade) { const k = ease((t - fade) / 0.6); co = 1 - k; cur = { x: cur.x + (REST.x - cur.x) * k * 0.15, y: cur.y + (REST.y - cur.y) * k * 0.15 }; }
      await desk.mouse.move(cur.x, cur.y);
      const s = t - press < 0.25 ? 1 - 0.15 * Math.sin(Math.PI * (t - press) / 0.25) : 1;
      await desk.evaluate(([x, y, s, co]) => { const c = document.getElementById('__cursor'); c.style.transform = `translate(${x - 5}px, ${y - 3}px) scale(${s})`; c.style.opacity = String(co); }, [cur.x, cur.y, s, co]);
      await step(desk);
      await desk.screenshot({ path: `${OUT}/d_${String(n).padStart(4, '0')}.png` });
      if (n % 60 === 0) console.log('desk', n);
    }
  }
  await part(PART1, true);
  const split = n;
  // off camera: the drawer closes (no animation: the page jumps up), and the page settles
  await desk.keyboard.press('Escape');
  for (let i = 0; i < 30; i++) await step(desk);
  press = -9;
  await part(PART2, false);
  console.log('desk frames', n, 'part 2 from', split);
  // ---- phone: its own draw on the 3 players' page
  const phone = await open(b, { viewport: { width: 376, height: 822 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, '/games-for-3-players/', 2);
  await phone.evaluate(() => {
    const r = document.createElement('div'); r.id = '__tap';
    Object.assign(r.style, { position: 'fixed', zIndex: 99999, width: '44px', height: '44px', margin: '-22px 0 0 -22px', borderRadius: '50%', background: 'rgb(255 255 255 / 55%)', boxShadow: '0 0 0 2px rgb(0 0 0 / 15%)', pointerEvents: 'none', opacity: '0' });
    document.documentElement.append(r);
  });
  await freeze(phone);
  const TAP = 0.3; let tapAt = null;
  for (let f = 0; f < Math.round(2.8 * FPS); f++) {
    const t = f / FPS;
    if (!tapAt && t >= TAP) { const r = await phone.locator('.fab').boundingBox(); tapAt = { x: r.x + r.width / 2, y: r.y + r.height / 2 }; await phone.tap('.fab'); }
    const k = tapAt ? (t - TAP) / 0.45 : -1;
    await phone.evaluate(([p, k]) => { const r = document.getElementById('__tap'); if (!p) return; r.style.left = p.x + 'px'; r.style.top = p.y + 'px'; r.style.opacity = k >= 0 && k < 1 ? String(1 - k) : '0'; r.style.transform = `scale(${0.6 + 0.6 * Math.max(0, k)})`; }, [tapAt, k]);
    await step(phone);
    await phone.screenshot({ path: `${OUT}/m_${String(f).padStart(4, '0')}.png` });
  }
  await b.close();
})();
