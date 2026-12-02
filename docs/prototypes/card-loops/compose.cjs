// Edits the recorded frames into the loop: the computer alone, the window morphing into the phone (variant A; B fades,
// C slides, D flips, the variants shown to Grégoire on 30 November 2026), then back, with the camera. Writes alt-<V>/.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
// Usage: node compose.cjs [variant] [frames dir] [output suffix] [slug]   (slug: lyrix by default, obaine, whatweplay, combimac or sncf)
const V = process.argv[2] || 'A', SRC = process.argv[3] || 'frames', OUT = `alt-${V}` + (process.argv[4] || '');
const SLUG = process.argv[5] || 'lyrix';
const FPS = 60;
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a, b, k) => a + (b - a) * k;
const DESK = { x: 420, y: 170, w: 1720, h: 1400, r: 22, bar: 1, bezel: 0, mix: 0 };
const PH = { x: 972, y: 70, w: 616, h: 1300, r: 83, bar: 0, bezel: 19, mix: 1 };
const mixBox = (A, B, k) => Object.fromEntries(Object.keys(A).map((key) => [key, lerp(A[key], B[key], k)]));
// Each loop's edit: its timeline ([kind, seconds, frames]), its camera over the desktop's frames (time, x, y, zoom), the
// address in the window's bar and the glow's colour.
const CONFIG = {
  lyrix: {
    url: 'lyrix.mintymoon.app', glow: '242 106 46',
    segs: [
      { kind: 'desk', dur: 7.4, d0: 0, sp: 540 / (7.4 * 60) },
      { kind: 'to-phone', dur: 0.8, d: 540, m: 490 },
      { kind: 'phone', dur: 2.8, m0: 490, sp: 192 / (2.8 * 60) },
      { kind: 'to-desk', dur: 0.8, d: 540, m: 682, camFrom: 1.08 },
      { kind: 'desk', dur: 3.5, d0: 540, sp: 258 / (3.5 * 60) },
    ],
    camKeys: [[0, 640, 360, 1], [0.6, 640, 360, 1], [1.4, 620, 506, 1.25], [4.9, 620, 506, 1.25], [5.6, 598, 352, 1.25], [8.2, 598, 352, 1.25], [9.0, 640, 360, 1], [99, 640, 360, 1]],
  },
  obaine: {
    url: 'obaine.fr', glow: '232 54 93',
    segs: [
      { kind: 'desk', dur: 7.4, d0: 0, sp: 1 },
      { kind: 'to-phone', dur: 0.8, d: 443, m: 0 },
      { kind: 'phone', dur: 2.8, m0: 0, sp: 1 },
      { kind: 'to-desk', dur: 0.8, d: 444, m: 167, camFrom: 1.08 },
      { kind: 'desk', dur: 3.5, d0: 444, sp: 1 },
    ],
    camKeys: [[0, 640, 360, 1], [2.3, 640, 360, 1], [3.0, 640, 440, 1.2], [5.9, 640, 440, 1.2], [6.5, 640, 400, 1.12], [7.0, 640, 400, 1.12], [7.4, 640, 360, 1], [99, 640, 360, 1]],
  },
  // What we play?: recorded by record-whatweplay.cjs from its repository's own script; the computer's part 2 starts at
  // frame 336, after the drawer closed off camera
  whatweplay: {
    url: 'whatweplay.mintymoon.app', glow: '236 72 153',
    segs: [
      { kind: 'desk', dur: 5.5, d0: 0, sp: 1 },
      { kind: 'to-phone', dur: 0.8, d: 329, m: 0 },
      { kind: 'phone', dur: 2.8, m0: 0, sp: 1 },
      { kind: 'to-desk', dur: 0.8, d: 336, m: 167, camFrom: 1.08 },
      { kind: 'desk', dur: 5.6, d0: 336, sp: 1 },
    ],
    camKeys: [[0, 640, 360, 1], [0.4, 640, 360, 1], [0.9, 640, 320, 1.25], [3.8, 640, 320, 1.25], [4.4, 640, 405, 1.1], [4.9, 640, 405, 1.1], [5.5, 640, 360, 1], [5.6, 640, 360, 1], [6.0, 700, 300, 1.2], [7.3, 700, 300, 1.2], [7.9, 640, 360, 1], [99, 640, 360, 1]],
  },
  // Littérature & Combinatoire: recorded by record-combimac.cjs from its live site; the sonnets (frames 0 to 131), the
  // tale (132 to 299, softened by dissolve.py) and the bristols from frame 300
  combimac: {
    url: 'combimac.oulico.fr', glow: '200 196 253',
    segs: [
      { kind: 'desk', dur: 5.0, d0: 0, sp: 1 },
      { kind: 'to-phone', dur: 0.8, d: 299, m: 0 },
      { kind: 'phone', dur: 2.8, m0: 0, sp: 1 },
      { kind: 'to-desk', dur: 0.8, d: 300, m: 167, camFrom: 1.08 },
      { kind: 'desk', dur: 4.2, d0: 300, sp: 1 },
    ],
    camKeys: [[0, 640, 360, 1], [99, 640, 360, 1]],
  },
  // SNCF Wrapped: recorded by record-sncf.cjs from its own app and a fictional export; the computer's part 2 (the map of
  // France, then the share card) starts at frame 396
  sncf: {
    url: 'sncfwrapped.mintymoon.app', glow: '128 216 248',
    segs: [
      { kind: 'desk', dur: 5.6, d0: 0, sp: 1 },
      { kind: 'to-phone', dur: 0.8, d: 335, m: 0 },
      { kind: 'phone', dur: 2.8, m0: 0, sp: 1 },
      { kind: 'to-desk', dur: 0.8, d: 396, m: 167, camFrom: 1.08 },
      { kind: 'desk', dur: 5.0, d0: 396, sp: 1 },
    ],
    camKeys: [[0, 640, 360, 1], [1.0, 640, 360, 1], [1.5, 640, 360, 1.2], [2.9, 640, 360, 1.2], [3.4, 640, 360, 1], [8.9, 640, 360, 1], [9.4, 800, 400, 1.15], [10.1, 800, 400, 1.15], [10.6, 640, 360, 1], [99, 640, 360, 1]],
  },
};
const { segs, camKeys, url, glow } = CONFIG[SLUG];
const camAt = (t) => { for (let i = 1; i < camKeys.length; i++) if (t <= camKeys[i][0]) { const a = camKeys[i - 1], b = camKeys[i]; const k = ease((t - a[0]) / (b[0] - a[0])); return [lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)]; } return [640, 360, 1]; };
const f = (dir, kind, i) => 'file://' + path.resolve(dir, `${kind}_${String(i).padStart(4, '0')}.png`);

function transition(k, toPhone) {
  // k: 0..1 eased progress from the source device to the target device
  const p = toPhone ? k : 1 - k; // p: 0 = desk shown, 1 = phone shown
  if (V === 'A') return { a: mixBox(DESK, PH, p), b: null };
  if (V === 'B') { const od = 1 - ease(Math.min(1, p / 0.6)), op = ease(Math.max(0, (p - 0.4) / 0.6));
    return { a: { ...DESK, o: od, t: `scale(${lerp(1, 0.96, p)})` }, b: { ...PH, o: op, t: `scale(${lerp(1.04, 1, p)})` } }; }
  if (V === 'C') return { a: { ...DESK, t: `translateX(${-p * 2300}px)` }, b: { ...PH, t: `translateX(${(1 - p) * 1800}px)` } };
  if (V === 'D') { // flip about the vertical axis: first half the desk turns away, second half the phone turns in
    if (p < 0.5) return { a: { ...DESK, t: `perspective(2600px) rotateY(${-ease(p * 2) * 90}deg)`, to: '50% 40%' }, b: null };
    return { a: null, b: { ...PH, t: `perspective(2600px) rotateY(${(1 - ease((p - 0.5) * 2)) * 90}deg)` } }; }
}

module.exports = { CONFIG };
if (require.main === module) (async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const pg = await b.newPage({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 0.5 });
  await pg.goto('file://' + path.resolve('compose.html') + `?url=${encodeURIComponent(url)}&glow=${encodeURIComponent(glow)}`);
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT);
  let n = 0;
  for (const s of segs) {
    const N = Math.round(s.dur * FPS);
    for (let i = 0; i < N; i++, n++) {
      const t = i / FPS;
      let st, imgs, cam = [640, 360, 1];
      if (s.kind === 'desk') { const di = s.d0 + Math.round(i * s.sp); imgs = { a: [f(SRC, 'd', di), null] }; st = { a: DESK, b: null }; cam = camAt(di / FPS); }
      else if (s.kind === 'phone') { const mi = s.m0 + Math.round(i * s.sp); imgs = { a: [null, f(SRC, 'm', mi)], b: [null, f(SRC, 'm', mi)] }; st = V === 'A' ? { a: PH, b: null } : { a: null, b: PH }; cam = [640, 330, lerp(1, 1.08, ease(t / s.dur))]; }
      else { const k = ease(i / (N - 1)); st = transition(k, s.kind === 'to-phone'); if (s.camFrom) cam = [640, lerp(330, 360, k), lerp(s.camFrom, 1, k)]; imgs = { a: [f(SRC, 'd', s.d), f(SRC, 'm', s.m)], b: [f(SRC, 'd', s.d), f(SRC, 'm', s.m)] }; }
      await pg.evaluate(async ({ st, imgs, cam }) => {
        if (imgs.a) await window.setImgs('a', imgs.a[0], imgs.a[1]);
        if (imgs.b) await window.setImgs('b', imgs.b[0], imgs.b[1]);
        window.box('a', st.a); window.box('b', st.b); window.cam(...cam);
      }, { st, imgs, cam });
      await pg.screenshot({ path: `${OUT}/c_${String(n).padStart(4, '0')}.png` });
    }
  }
  console.log('frames', n);
  await b.close();
})();
