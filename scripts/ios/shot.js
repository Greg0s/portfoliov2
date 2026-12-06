// Injected by scripts/ios/serve.ts into a page asked with `?ios=<name>`: keeps each WebGL drawing readable, then sends
// the planet's canvas as a JPEG at 10 s (`POST /shot`). The simulator's own screenshots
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
      type.startsWith('webgl') ? { ...options, preserveDrawingBuffer: true } : options,
    );
  };
  const shoot = async (at) => {
    // The planet's own canvas, sharp (600 px at most), on the night's black: what the loops or the live planet draw.
    const planet = document.querySelector('.planet-canvas');
    if (!planet || !planet.width) return;
    const size = Math.min(600, planet.width);
    const out = document.createElement('canvas');
    out.width = size;
    out.height = Math.round((planet.height * size) / planet.width);
    const context = out.getContext('2d');
    context.fillStyle = '#05070c';
    context.fillRect(0, 0, out.width, out.height);
    context.drawImage(planet, 0, 0, out.width, out.height);
    await fetch(`/shot?name=${name}-${at}`, { method: 'POST', body: out.toDataURL('image/jpeg', 0.85) });
  };
  for (const at of [10]) setTimeout(() => shoot(at), at * 1000);
  if (next) setTimeout(() => location.assign(next), 17000);
})();
