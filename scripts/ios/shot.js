// Injected by scripts/ios/serve.ts into a page asked with `?ios=<name>`: keeps the planet's drawing readable (its canvas alone: the others, slowed, would mark the device slow), then sends
// the planet's canvas as a JPEG once it is ready (`POST /shot`). The simulator's own screenshots
// hang once the planet plays, so the page takes its own. Then it opens the next page, if `next` names one.
(() => {
  const params = new URLSearchParams(location.search);
  const name = params.get('ios');
  const next = params.get('next');
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, options) {
    return getContext.call(
      this,
      type,
      type.startsWith('webgl') && this.classList.contains('planet-canvas')
        ? { ...options, preserveDrawingBuffer: true }
        : options,
    );
  };
  // Once the planet says it is ready (and 3 s more, for the scarf to move), its own canvas, sharp (600 px at most),
  // on the night's black; or, after 60 s, what the page holds instead, as a report.
  const ready = () => performance.getEntriesByName('journey:planet-ready').length > 0;
  const shoot = async () => {
    const planet = [...document.querySelectorAll('.planet-canvas')].find(
      (canvas) => canvas.width && canvas.isConnected,
    );
    if (!planet) return false;
    const size = Math.min(600, planet.width);
    const out = document.createElement('canvas');
    out.width = size;
    out.height = Math.round((planet.height * size) / planet.width);
    const context = out.getContext('2d');
    context.fillStyle = '#05070c';
    context.fillRect(0, 0, out.width, out.height);
    context.drawImage(planet, 0, 0, out.width, out.height);
    await fetch(`/shot?name=${name}`, { method: 'POST', body: out.toDataURL('image/jpeg', 0.85) });
    return true;
  };
  const started = Date.now();
  let readyAt = 0;
  const wait = async () => {
    if (!readyAt && ready()) readyAt = Date.now();
    if (readyAt && Date.now() - readyAt >= 3000 && (await shoot())) return true;
    if (Date.now() - started < 60000) return new Promise((done) => setTimeout(() => done(wait()), 1000));
    const canvases = [...document.querySelectorAll('canvas')].map((canvas) => `${canvas.className} ${canvas.width}`);
    await fetch('/report', { method: 'POST', body: JSON.stringify({ page: name, ready: ready(), canvases }) });
    return false;
  };
  void new Promise((done) => setTimeout(done, 3000)).then(wait).then(() => {
    if (next) location.assign(next);
  });
})();
