// Littérature & Combinatoire (Combimac) storyboard, recorded frame by frame from its live site (https://combimac.oulico.fr,
// public texts from its own API). Computer: the sonnets, three verses replaced one by one, then « Conserver » keeps one
// verse and every other changes at once; off camera, the creations page opens; then its filters (Vidéo, Objet, Tout).
// Phone: the haikus, generated twice (each answer slides out and back in, 1.5 s).
// Usage: node record-combimac.cjs   (frames into frames-combimac/)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const FPS = 60, DT = 1000 / FPS;
const BASE = process.env.COMBIMAC_URL || 'https://combimac.oulico.fr';
const OUT = path.join(__dirname, 'frames-combimac');
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

// The texts come from the site's API: every click waits, out of the frozen clock, until its answers have arrived.
function tracker(p) {
  let n = 0;
  p.on('request', () => n++);
  p.on('requestfinished', () => n--);
  p.on('requestfailed', () => n--);
  return async () => { await p.waitForTimeout(80); for (let i = 0; n > 0 && i < 100; i++) await p.waitForTimeout(50); await p.waitForTimeout(60); };
}
async function open(ctx, url) {
  const p = await ctx.newPage();
  const idle = tracker(p);
  await p.clock.install();
  await p.goto(BASE + url, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  for (let i = 0; i < 4; i++) { await p.clock.runFor(500); await p.waitForTimeout(150); }
  await idle();
  await freeze(p);
  return { p, idle };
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

const verse = (n) => (p) => p.locator(`#line${n}`);
const filter = (name) => (p) => p.locator('#myBtnContainer button, .btn', { hasText: name }).first();
const REST = { x: 1180, y: 900 };
// The computer's two parts, in seconds of each part
const PART1 = { url: '/pages/sonnets.html', dur: 6.8, script: [
  // the page needs a mode before a verse answers a click: « Remplacer » first
  { t: 0.2, move: (p) => p.locator('#replace'), dur: 0.5 }, { t: 0.8, click: true },
  { t: 1.1, move: verse(2), dur: 0.45 }, { t: 1.65, click: true },
  { t: 2.0, move: verse(7), dur: 0.4 }, { t: 2.5, click: true },
  { t: 2.85, move: verse(10), dur: 0.4 }, { t: 3.35, click: true },
  { t: 3.75, move: (p) => p.locator('#keep'), dur: 0.5 }, { t: 4.35, click: true },
  { t: 4.7, move: verse(6), dur: 0.5 }, { t: 5.3, click: true },
] };
const PART2 = { url: '/pages/creations.html', dur: 3.4, fade: 2.8, script: [
  { t: 0.1, move: filter('Vidéo'), dur: 0.45 }, { t: 0.6, click: true },
  { t: 0.95, move: filter('Objet'), dur: 0.4 }, { t: 1.4, click: true },
  { t: 1.75, move: filter('Tout'), dur: 0.4 }, { t: 2.2, click: true },
] };
const PHONE = { dur: 3.2, taps: [0.3, 1.6] };

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1121 }, deviceScaleFactor: 1.5, locale: 'fr-FR' });
  let cur = { ...REST }, n = 0;
  async function part({ url, dur, script, fade }, first) {
    const { p, idle } = await open(ctx, url);
    await cursorEl(p);
    const q = [...script];
    let move = null, press = -9;
    for (let f = 0; f < Math.round(dur * FPS); f++, n++) {
      const t = f / FPS;
      while (q.length && q[0].t <= t) {
        const e = q.shift();
        if (e.move) { const r = await e.move(p).boundingBox(); move = { from: { ...cur }, to: { x: r.x + Math.min(r.width / 2, 90), y: r.y + r.height / 2 }, t0: t, dur: e.dur }; }
        else if (e.click) { press = t; await p.mouse.click(cur.x, cur.y); await idle(); }
      }
      if (move) { const k = ease((t - move.t0) / move.dur); cur = { x: move.from.x + (move.to.x - move.from.x) * k, y: move.from.y + (move.to.y - move.from.y) * k }; if (k >= 1) move = null; }
      let co = 1;
      if (first) co = Math.min(1, Math.max(0, (t - 0.1) / 0.3));
      else if (t >= fade) { const k = ease((t - fade) / 0.6); co = 1 - k; }
      await p.mouse.move(cur.x, cur.y);
      const s = t - press < 0.25 ? 1 - 0.15 * Math.sin(Math.PI * (t - press) / 0.25) : 1;
      await p.evaluate(([x, y, s, co]) => { const c = document.getElementById('__cursor'); c.style.transform = `translate(${x - 5}px, ${y - 3}px) scale(${s})`; c.style.opacity = String(co); }, [cur.x, cur.y, s, co]);
      await step(p);
      await p.screenshot({ path: `${OUT}/d_${String(n).padStart(4, '0')}.png` });
      if (n % 60 === 0) console.log('desk', n);
    }
    await p.close();
  }
  await part(PART1, true);
  const split = n;
  await part(PART2, false);
  console.log('desk frames', n, 'part 2 from', split);
  // ---- phone: the haikus, generated twice
  const pctx = await b.newContext({ viewport: { width: 376, height: 822 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'fr-FR' });
  const { p: phone, idle } = await open(pctx, '/pages/haikus.html');
  await phone.evaluate(() => {
    const r = document.createElement('div'); r.id = '__tap';
    Object.assign(r.style, { position: 'fixed', zIndex: 99999, width: '44px', height: '44px', margin: '-22px 0 0 -22px', borderRadius: '50%', background: 'rgb(0 0 0 / 22%)', boxShadow: '0 0 0 2px rgb(255 255 255 / 60%)', pointerEvents: 'none', opacity: '0' });
    document.documentElement.append(r);
  });
  const TAPS = [...PHONE.taps]; let tap = -9, at = null;
  for (let f = 0; f < Math.round(PHONE.dur * FPS); f++) {
    const t = f / FPS;
    if (TAPS.length && t >= TAPS[0]) { TAPS.shift(); const r = await phone.locator('#generate').boundingBox(); at = { x: r.x + r.width / 2, y: r.y + r.height / 2 }; tap = t; await phone.tap('#generate'); await idle(); }
    const k = (t - tap) / 0.45;
    await phone.evaluate(([p, k]) => { const r = document.getElementById('__tap'); if (!p) return; r.style.left = p.x + 'px'; r.style.top = p.y + 'px'; r.style.opacity = k >= 0 && k < 1 ? String(1 - k) : '0'; r.style.transform = `scale(${0.6 + 0.6 * Math.max(0, k)})`; }, [at, k]);
    await step(phone);
    await phone.screenshot({ path: `${OUT}/m_${String(f).padStart(4, '0')}.png` });
  }
  await b.close();
})();
