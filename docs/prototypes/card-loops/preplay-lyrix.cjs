// Plays the archive days the Lyrix loop starts from, so that its collection is not empty: writes state.json.
const { chromium } = require('playwright');
const days = { '2026-11-29': ['mon', 'amour', 'je', 'tu'], '2026-11-28': ['on', 'brûlera', 'encore'], '2026-11-27': ['dommage'], '2026-11-26': ['roméo', 'kiffe', 'juliette'], '2026-11-25': ['paris', 'seychelles'], '2026-11-23': ['avenir'], '2026-11-21': [], };
(async () => {
  const b = await chromium.launch({ args: ['--no-proxy-server'] });
  const c = await b.newContext({ viewport: { width: 1440, height: 1121 } });
  await c.addInitScript(() => { localStorage.setItem('lyrix:tour-seen', '1'); localStorage.setItem('lyrix:theme', 'dark'); });
  const p = await c.newPage();
  for (const [d, ws] of Object.entries(days)) {
    if (!ws.length) continue;
    await p.goto(`http://localhost:5173/archives/${d}`, { waitUntil: 'networkidle' });
    const input = p.getByPlaceholder(/Propose un mot/);
    for (const w of ws) { await input.fill(w); await input.press('Enter'); await p.waitForTimeout(500); }
    await p.waitForTimeout(800);
    if (d === '2026-11-27') await p.screenshot({ path: 'v-victory.png' });
  }
  await p.goto('http://localhost:5173/archives', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  await p.screenshot({ path: 'v-archives.png' });
  await c.storageState({ path: 'state.json' });
  await b.close();
})();
