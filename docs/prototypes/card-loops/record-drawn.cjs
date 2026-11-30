// Records a drawn loop (siemens.html, perfmanager.html: a page drawn entirely from its time, no app to run) frame by
// frame. Serves the repository root (three.js from node_modules, screenshots from .design-assets), then writes
// renders/<page>/c_*.png at 60 fps.
// Usage: node record-drawn.cjs <page> [scale]   (1.5 by default: 1920 × 1080, enough for the 1120 px loop)
//        node record-drawn.cjs <page> cover     (the first frame at 2560 × 1440: cover-final.png)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg' };
const FPS = 60;
const [name, arg] = process.argv.slice(2);
const server = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(ROOT) || !fs.existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
server.listen(0, async () => {
  const port = server.address().port;
  const cover = arg === 'cover';
  const scale = cover ? 2 : Number(arg ?? 1.5);
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-proxy-server', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: scale });
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(`http://localhost:${port}/docs/prototypes/card-loops/${name}.html`);
  await page.waitForFunction(() => window.ready);
  if (cover) {
    await page.evaluate(() => window.render(0));
    await page.screenshot({ path: path.join(__dirname, 'cover-final.png') });
  } else {
    const out = path.join(__dirname, 'renders', name);
    fs.mkdirSync(out, { recursive: true });
    const n = Math.round((await page.evaluate(() => window.DUR)) * FPS);
    // FROM and TO (frame numbers) split the work between several runs.
    for (let f = Number(process.env.FROM ?? 0); f < Math.min(n, Number(process.env.TO ?? n)); f++) {
      await page.evaluate((t) => window.render(t), f / FPS);
      await page.screenshot({ path: `${out}/c_${String(f).padStart(4, '0')}.png` });
      if (f % 60 === 0) console.log(`${f}/${n}`);
    }
  }
  await browser.close();
  server.close();
});
