// Renders a loop's first frame at full size (2560 × 1440), the project's new cover: `src/content/projects/<slug>/cover.jpg`.
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const pg = await b.newPage({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
  await pg.goto('file://' + path.resolve('compose.html'));
  await pg.evaluate(async (src) => { await window.setImgs('a', src, null); window.box('a', { x: 420, y: 170, w: 1720, h: 1400, r: 22, bar: 1, bezel: 0, mix: 0 }); window.box('b', null); window.cam(640, 360, 1); }, 'file://' + path.resolve('frames/d_0000.png'));
  await pg.screenshot({ path: 'cover-final.png' });
  await b.close();
})();
