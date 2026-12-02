// SNCF Wrapped storyboard, recorded frame by frame from its own app run locally (`npm ci && npx vite --port 5173` in its
// repository), with a fictional export made by its own script (`npm run sample -- lyon.csv --profile lyon`).
// Computer: the landing, « Voir mon récap », the file chosen in the import sheet, the 2026 recap, then the next stop and
// its kilometres rolling; off camera, on to « Ta France, version rails », whose map draws itself, then the terminus
// and the share card's formats. Phone: what it cost (the months' bars), then the destinations.
// Usage: SNCF_CSV=<fictional export> node record-sncf.cjs   (frames into frames-sncf/)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const FPS = 60, DT = 1000 / FPS;
const BASE = process.env.SNCF_URL || 'http://localhost:5173';
const CSV = process.env.SNCF_CSV;
const OUT = path.join(__dirname, 'frames-sncf');
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

async function open(b, opts) {
  const ctx = await b.newContext({ locale: 'fr-FR', colorScheme: 'dark', ...opts });
  await ctx.route(/goatcounter|gc\.zgo\.at/, (r) => r.abort());
  const p = await ctx.newPage();
  await p.clock.install();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  for (let i = 0; i < 8; i++) { await p.clock.runFor(500); await p.waitForTimeout(120); }
  return p;
}
// The page's own clock stops between frames: its scripted glides and counters (requestAnimationFrame and
// performance.now) move only as frames are taken, instead of finishing in real time while the frames are saved.
async function freeze(p) {
  await p.clock.pauseAt((await p.evaluate(() => Date.now())) + 50);
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Animation.enable');
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 });
}
async function step(p, dt = DT) {
  await p.clock.runFor(dt);
  await p.evaluate((dt) => { for (const a of document.getAnimations()) if (a.playState === 'running' || a.playState === 'paused') a.currentTime = (a.currentTime ?? 0) + dt; }, dt);
}
// Time passing off camera, animations included
async function wait(p, ms) { for (let t = 0; t < ms; t += 50) await step(p, 50); }
async function cursorEl(p) {
  await p.evaluate(() => {
    const c = document.createElement('div'); c.id = '__cursor';
    c.innerHTML = '<svg width="26" height="26" viewBox="0 0 26 26"><path d="M5 3 L5 21 L10 16.5 L13.5 23.5 L16.5 22 L13 15 L19.5 15 Z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    Object.assign(c.style, { position: 'fixed', left: '0', top: '0', zIndex: 99999, pointerEvents: 'none', filter: 'drop-shadow(0 2px 3px rgb(0 0 0 / 45%))', transformOrigin: '5px 3px', opacity: '0' });
    document.documentElement.append(c);
  });
}

const next = (p) => p.locator('.stops-display:visible').last();
const REST = { x: 1180, y: 900 };
// The computer's two parts, in seconds of each part
const PART1 = { dur: 6.6, cursorIn: true, script: [
  { t: 0.3, move: (p) => p.locator('.stops-btn:visible').first(), dur: 0.5 }, { t: 0.9, click: true },
  { t: 1.25, move: (p) => p.locator('.drop-btn'), dur: 0.45 }, { t: 1.8, click: true, file: true },
  { t: 2.3, move: (p) => p.locator('.sheet-cta'), dur: 0.45 }, { t: 2.85, click: true },
  { t: 3.35, move: next, dur: 0.5 }, { t: 3.9, click: true },
] };
// Ends on « Quitter », back to the landing the loop starts from.
const PART2 = { dur: 5.0, fade: 4.4, script: [
  { t: 0.9, move: next, dur: 0.45 }, { t: 1.4, click: true },
  { t: 2.45, move: (p) => p.locator('.w-toggle button', { hasText: '4:5' }), dur: 0.4 }, { t: 2.9, click: true },
  { t: 3.1, move: (p) => p.locator('.w-toggle button', { hasText: 'Carré' }), dur: 0.3 }, { t: 3.45, click: true },
  { t: 3.6, move: (p) => p.getByRole('button', { name: 'Quitter le récap' }), dur: 0.4 }, { t: 4.05, click: true },
] };
const PHONE = { dur: 2.8, taps: [1.3] };

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-proxy-server'] });
  // ---- computer
  const desk = await open(b, { viewport: { width: 1440, height: 1121 }, deviceScaleFactor: 1.5 });
  await cursorEl(desk);
  await freeze(desk);
  let cur = { ...REST }, n = 0;
  async function part({ dur, script, fade, cursorIn }) {
    const q = [...script];
    let move = null, press = -9;
    for (let f = 0; f < Math.round(dur * FPS); f++, n++) {
      const t = f / FPS;
      while (q.length && q[0].t <= t) {
        const e = q.shift();
        if (e.move) { const r = await e.move(desk).boundingBox(); move = { from: { ...cur }, to: { x: r.x + Math.min(r.width / 2, 90), y: r.y + r.height / 2 }, t0: t, dur: e.dur }; }
        else if (e.click && e.file) { press = t; const [fc] = await Promise.all([desk.waitForEvent('filechooser'), desk.mouse.click(cur.x, cur.y)]); await fc.setFiles(CSV); await desk.waitForTimeout(400); }
        else if (e.click) { press = t; await desk.mouse.click(cur.x, cur.y); await desk.waitForTimeout(150); }
      }
      if (move) { const k = ease((t - move.t0) / move.dur); cur = { x: move.from.x + (move.to.x - move.from.x) * k, y: move.from.y + (move.to.y - move.from.y) * k }; if (k >= 1) move = null; }
      let co = 1;
      if (cursorIn) co = Math.min(1, Math.max(0, (t - 0.1) / 0.3));
      else if (fade && t >= fade) co = 1 - ease((t - fade) / 0.6);
      await desk.mouse.move(cur.x, cur.y);
      const s = t - press < 0.25 ? 1 - 0.15 * Math.sin(Math.PI * (t - press) / 0.25) : 1;
      await desk.evaluate(([x, y, s, co]) => { const c = document.getElementById('__cursor'); c.style.transform = `translate(${x - 5}px, ${y - 3}px) scale(${s})`; c.style.opacity = String(co); }, [cur.x, cur.y, s, co]);
      await step(desk);
      await desk.screenshot({ path: `${OUT}/d_${String(n).padStart(4, '0')}.png` });
      if (n % 60 === 0) console.log('desk', n);
    }
  }
  await part(PART1);
  const split = n;
  // off camera: from the kilometres to « Ta France, version rails » (stop 6), one stop at a time
  for (let i = 0; i < 5; i++) { await desk.keyboard.press('ArrowDown'); await wait(desk, 1500); }
  await wait(desk, 200);
  await part(PART2);
  console.log('desk frames', n, 'part 2 from', split);
  // ---- phone: the export opened off camera, then what it cost and the destinations
  const phone = await open(b, { viewport: { width: 376, height: 822 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await phone.locator('.stops-btn:visible').first().tap(); await wait(phone, 700);
  await phone.locator('input[type=file]').setInputFiles(CSV); await phone.waitForTimeout(400); await wait(phone, 500);
  await phone.locator('.sheet-cta').tap(); await wait(phone, 1500);
  for (let i = 0; i < 2; i++) { await next(phone).tap(); await wait(phone, i ? 900 : 1500); }
  await phone.evaluate(() => {
    const r = document.createElement('div'); r.id = '__tap';
    Object.assign(r.style, { position: 'fixed', zIndex: 99999, width: '44px', height: '44px', margin: '-22px 0 0 -22px', borderRadius: '50%', background: 'rgb(255 255 255 / 55%)', boxShadow: '0 0 0 2px rgb(0 0 0 / 15%)', pointerEvents: 'none', opacity: '0' });
    document.documentElement.append(r);
  });
  await freeze(phone);
  const TAPS = [...PHONE.taps]; let tap = -9, at = null;
  for (let f = 0; f < Math.round(PHONE.dur * FPS); f++) {
    const t = f / FPS;
    if (TAPS.length && t >= TAPS[0]) { TAPS.shift(); const r = await next(phone).boundingBox(); at = { x: r.x + r.width / 2, y: r.y + r.height / 2 }; tap = t; await next(phone).tap(); }
    const k = (t - tap) / 0.45;
    await phone.evaluate(([p, k]) => { const r = document.getElementById('__tap'); if (!p) return; r.style.left = p.x + 'px'; r.style.top = p.y + 'px'; r.style.opacity = k >= 0 && k < 1 ? String(1 - k) : '0'; r.style.transform = `scale(${0.6 + 0.6 * Math.max(0, k)})`; }, [at, k]);
    await step(phone);
    await phone.screenshot({ path: `${OUT}/m_${String(f).padStart(4, '0')}.png` });
  }
  await b.close();
})();
