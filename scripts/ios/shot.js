// Injected by scripts/ios/serve.ts into a page asked with `?ios=<name>`: keeps each WebGL drawing readable, then sends
// what the page's canvases show, as a small JPEG, at 3, 8 and 15 s (`POST /shot`). The simulator's own screenshots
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
    const scale = 300 / innerWidth;
    const out = document.createElement('canvas');
    out.width = 300;
    out.height = Math.round(innerHeight * scale);
    const context = out.getContext('2d');
    context.fillStyle = getComputedStyle(document.body).backgroundColor || '#000';
    context.fillRect(0, 0, out.width, out.height);
    // The canvases and images, in the page's order (close enough to how they stack here), at their opacity.
    for (const element of document.querySelectorAll('canvas, img')) {
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      if (!box.width || !box.height || style.visibility === 'hidden' || style.display === 'none') continue;
      let opacity = 1;
      for (let node = element; node instanceof Element; node = node.parentElement) {
        opacity *= Number(getComputedStyle(node).opacity);
      }
      if (!opacity) continue;
      try {
        context.globalAlpha = opacity;
        context.drawImage(element, box.x * scale, box.y * scale, box.width * scale, box.height * scale);
      } catch {
        // A canvas that cannot be read is left out.
      }
    }
    await fetch(`/shot?name=${name}-${at}`, { method: 'POST', body: out.toDataURL('image/jpeg', 0.7) });
  };
  for (const at of [3, 8, 15]) setTimeout(() => shoot(at), at * 1000);
  if (next) setTimeout(() => location.assign(next), 17000);
})();
