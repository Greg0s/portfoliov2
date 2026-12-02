// Lyrix storyboard v2: deterministic, frame by frame. Desktop: solo, an archive day found, the archives, a new song.
// Phone: a room on today's song, where friends' words arrive.
const { chromium } = require('playwright');
const fs = require('fs');
const FPS = 60, DT = 1000 / FPS;
const BASE = 'http://localhost:5173';
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const CH = 0.08;
const TYPE = (t, word) => [...[...word].map((c, i) => ({ t: t + i * CH, key: c })), { t: t + word.length * CH + 0.15, enter: true }];
// Desktop script
const D = [
  { t: 0.6, move: 'input', dur: 0.9 },
  ...TYPE(1.5, 'sein'), ...TYPE(2.9, 'mon'), ...TYPE(4.1, 'sous'),
  ...TYPE(5.6, 'grenade'), ...TYPE(6.9, 'la'),
  { t: 8.9, move: 'allArchives', dur: 0.7 }, { t: 9.7, click: 'allArchives' },
  { t: 11.4, move: 'tile22', dur: 0.8 }, { t: 12.3, click: 'tile22' },
];
const P = [ // phone (Léa); friends are hidden players
  { t: 1.2, friend: 0, word: 'you' }, { t: 4.4, friend: 1, word: 'looking' },
  ...TYPE(9.9, 'cherché'),
];
const DUR = 14.0;

async function ctx(b, opts, state) {
  const c = await b.newContext({ ...opts, ...(state ? { storageState: state } : {}) });
  await c.addInitScript(() => { localStorage.setItem('lyrix:tour-seen', '1'); localStorage.setItem('lyrix:theme', 'dark'); });
  return c;
}
const target = {
  input: (p) => p.getByPlaceholder(/Propose un mot/),
  allArchives: (p) => p.locator('.lyrix-victory-foot, [class*=victory]').getByRole('button', { name: 'Toutes les archives' }).or(p.locator('[class*=victory]').getByRole('link', { name: 'Toutes les archives' })).first(),
  tile22: (p) => p.locator('a, button').filter({ hasText: /22\s*nov/i }).first(),
};
async function freeze(p) {
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Animation.enable');
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 });
}
async function step(p) {
  await p.clock.runFor(DT);
  await p.evaluate((dt) => { for (const a of document.getAnimations()) if (a.playState === 'running' || a.playState === 'paused') a.currentTime = (a.currentTime ?? 0) + dt; }, DT);
}

(async () => {
  const b = await chromium.launch({ args: ['--no-proxy-server'] });
  // Friends host the room first.
  const host = await (await ctx(b, { viewport: { width: 1200, height: 900 } })).newPage();
  await host.goto(BASE + '/', { waitUntil: 'networkidle' });
  await host.getByRole('button', { name: 'Jouer à plusieurs' }).click();
  await host.getByRole('button', { name: 'Créer un salon' }).or(host.getByRole('tab', { name: 'Créer un salon' })).first().click();
  await host.getByPlaceholder(/Camille/).first().fill('Sam');
  await host.getByRole('button', { name: /Créer le salon/ }).last().click();
  await host.waitForTimeout(1200);
  const code = (await host.innerText('body')).match(/CODE DU SALON\s*\n\s*([A-Z0-9]{6})/i)[1];
  await host.getByRole('button', { name: 'Chercher ensemble' }).click();
  const join = async (p, name) => {
    await p.goto(`${BASE}/salon/${code}`, { waitUntil: 'networkidle' });
    const ps = p.getByPlaceholder(/Camille/); if (await ps.count()) await ps.first().fill(name);
    const jb = p.getByRole('button', { name: /Rejoindre/ }); if (await jb.count()) await jb.last().click();
    await p.waitForTimeout(1200);
    const ce = p.getByRole('button', { name: 'Chercher ensemble' }); if (await ce.count()) await ce.click();
    await p.waitForTimeout(300);
  };
  const ines = await (await ctx(b, { viewport: { width: 1200, height: 900 } })).newPage(); await join(ines, 'Inès');
  const friends = [host, ines];
  const phone = await (await ctx(b, { viewport: { width: 376, height: 822 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })).newPage();
  await phone.clock.install();
  await join(phone, 'Léa');
  for (const w of ['de', 'tu', 'me']) { const i = target.input(host); await i.fill(w); await i.press('Enter'); await host.waitForTimeout(600); }
  // Desktop: solo, collection already played, on 24 November.
  const desk = await (await ctx(b, { viewport: { width: 1440, height: 1121 }, deviceScaleFactor: 1.5 }, 'state.json')).newPage();
  await desk.clock.install();
  const pre = async (day, words) => {
    await desk.goto(`${BASE}/archives/${day}`, { waitUntil: 'networkidle' });
    const i = target.input(desk);
    for (const w of words) { await i.fill(w); await i.press('Enter'); await desk.waitForTimeout(500); }
  };
  await pre('2026-11-22', ['des', 'pas', 'moi']);
  await pre('2026-11-24', ['tu', 'que', 'toi']);
  await desk.goto(BASE + '/archives/2026-11-24', { waitUntil: 'networkidle' });
  await desk.waitForTimeout(800);
  await desk.evaluate(() => {
    const c = document.createElement('div'); c.id = '__cursor';
    c.innerHTML = '<svg width="26" height="26" viewBox="0 0 26 26"><path d="M5 3 L5 21 L10 16.5 L13.5 23.5 L16.5 22 L13 15 L19.5 15 Z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    Object.assign(c.style, { position: 'fixed', left: '0', top: '0', zIndex: 99999, pointerEvents: 'none', filter: 'drop-shadow(0 2px 3px rgb(0 0 0 / 45%))', transformOrigin: '5px 3px' });
    document.documentElement.append(c);
  });
  await target.input(desk).focus();
  for (const p of [desk, phone]) { await p.clock.runFor(3000); await freeze(p); }
  const mobInput = target.input(phone);
  let cur = { x: 1340, y: 700 }, move = null, press = 0;
  const N = Math.round(DUR * FPS);
  const dq = [...D], pq = [...P];
  const track = [];
  fs.rmSync('frames', { recursive: true, force: true }); fs.mkdirSync('frames');
  for (let f = 0; f < N; f++) {
    const t = f / FPS;
    while (dq.length && dq[0].t <= t) {
      const e = dq.shift();
      if (e.move) { const r = await target[e.move](desk).boundingBox(); move = { from: { ...cur }, to: { x: r.x + Math.min(r.width / 2, 90), y: r.y + r.height / 2 }, t0: t, dur: e.dur }; }
      else if (e.click) { press = t; await desk.mouse.click(cur.x, cur.y); await desk.waitForLoadState('networkidle'); await desk.waitForTimeout(250);
        if (e.click === 'allArchives') await desk.evaluate(() => window.scrollTo(0, 0)); }
      else if (e.enter) { const r = desk.waitForResponse((r) => r.url().includes('/api/')); await desk.keyboard.press('Enter'); await r; await desk.waitForTimeout(80); }
      else await desk.keyboard.type(e.key);
    }
    while (pq.length && pq[0].t <= t) {
      const e = pq.shift();
      if (e.friend !== undefined) { const fp = friends[e.friend]; const i = target.input(fp); await i.fill(e.word); await i.press('Enter'); await phone.waitForTimeout(700); }
      else if (e.enter) { await mobInput.press('Enter'); await phone.waitForTimeout(900); }
      else { await mobInput.focus(); await phone.keyboard.type(e.key); }
    }
    if (move) { const k = ease(Math.min(1, (t - move.t0) / move.dur)); cur = { x: move.from.x + (move.to.x - move.from.x) * k, y: move.from.y + (move.to.y - move.from.y) * k }; if (k >= 1) move = null; await desk.mouse.move(cur.x, cur.y); }
    const s = press && t - press < 0.25 ? 1 - 0.15 * Math.sin(Math.PI * (t - press) / 0.25) : 1;
    const co = Math.min(1, Math.max(0, (t - 0.45) / 0.3));
    await desk.evaluate(([x, y, s, co]) => { const c = document.getElementById('__cursor'); c.style.transform = `translate(${x - 5}px, ${y - 3}px) scale(${s})`; c.style.opacity = String(co); }, [cur.x, cur.y, s, co]);
    const sy = t < 4.8 ? 0 : t < 6.4 ? ease((t - 4.8) / 1.6) * 430 : t < 8.4 ? 430 : t < 9.6 ? (1 - ease((t - 8.4) / 1.2)) * 430 : 0;
    await phone.evaluate((y) => window.scrollTo(0, y), sy);
    await step(desk); await step(phone);
    await desk.screenshot({ path: `frames/d_${String(f).padStart(4, '0')}.png` });
    await phone.screenshot({ path: `frames/m_${String(f).padStart(4, '0')}.png` });
    if (f % 60 === 0) console.log('frame', f, desk.url());
  }
  await b.close();
})();
