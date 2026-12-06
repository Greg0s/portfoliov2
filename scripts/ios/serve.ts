/**
 * Serves the built site (`dist/`) for the iPhone simulator, and writes what its pages report (`POST /report`, JSON)
 * to `reports/`, one file per report: what Safari plays, and how the planet showed (`.github/workflows/ios.yml`).
 * Usage: `node scripts/ios/serve.ts [port]`.
 */
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve('dist');
const reports = resolve('reports');
const port = Number(process.argv[2] ?? 4321);
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.gz': 'application/gzip',
  '.xml': 'application/xml',
  '.pdf': 'application/pdf',
};
mkdirSync(reports, { recursive: true });
let count = 0;

createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  console.log(`${request.method ?? 'GET'} ${url.pathname}${url.search} ${request.headers.range ?? ''}`);
  if (request.method === 'POST' && url.pathname === '/report') {
    let body = '';
    request.on('data', (chunk: Buffer) => {
      body += chunk.toString();
    });
    request.on('end', () => {
      count += 1;
      writeFileSync(join(reports, `${String(count).padStart(2, '0')}.json`), body);
      console.log(`report ${String(count)}: ${body.slice(0, 2000)}`);
      response.writeHead(204).end();
    });
    return;
  }
  // A page's own screenshots (scripts/ios/shot.js), as JPEG files in shots/.
  if (request.method === 'POST' && url.pathname === '/shot') {
    let body = '';
    request.on('data', (chunk: Buffer) => {
      body += chunk.toString();
    });
    request.on('end', () => {
      const name = (url.searchParams.get('name') ?? 'shot').replace(/[^\w-]/g, '');
      mkdirSync('shots', { recursive: true });
      writeFileSync(join('shots', `${name}.jpg`), Buffer.from(body.replace(/^data:[^,]*,/, ''), 'base64'));
      console.log(`shot ${name}`);
      response.writeHead(204).end();
    });
    return;
  }
  if (url.pathname === '/ios-shot.js') {
    response.writeHead(200, { 'content-type': 'text/javascript' });
    createReadStream(resolve('scripts/ios/shot.js')).pipe(response);
    return;
  }
  // The probe of what Safari plays, beside the site.
  let path =
    url.pathname === '/ios-probe.html'
      ? resolve('scripts/ios/probe.html')
      : normalize(join(root, decodeURIComponent(url.pathname)));
  if (!path.startsWith(root) && !path.endsWith('probe.html')) {
    response.writeHead(403).end();
    return;
  }
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
  if (!existsSync(path)) {
    response.writeHead(404).end();
    return;
  }
  const size = statSync(path).size;
  const type = types[extname(path)] ?? 'application/octet-stream';
  // Safari asks videos by ranges, and plays nothing from a server that does not answer them.
  const range = /bytes=(\d*)-(\d*)/.exec(request.headers.range ?? '');
  if (range) {
    const start = range[1] ? Number(range[1]) : size - Number(range[2]);
    const end = range[1] && range[2] ? Number(range[2]) : size - 1;
    response.writeHead(206, {
      'content-type': type,
      'content-length': end - start + 1,
      'content-range': `bytes ${String(start)}-${String(end)}/${String(size)}`,
      'accept-ranges': 'bytes',
    });
    createReadStream(path, { start, end }).pipe(response);
    return;
  }
  // A page asked with ?ios= takes its own screenshots, from a script first in its head.
  if (type.startsWith('text/html') && url.searchParams.has('ios')) {
    const page = readFileSync(path, 'utf8').replace('<head>', '<head><script src="/ios-shot.js"></script>');
    response.writeHead(200, { 'content-type': type });
    response.end(page);
    return;
  }
  response.writeHead(200, { 'content-type': type, 'content-length': size, 'accept-ranges': 'bytes' });
  createReadStream(path).pipe(response);
}).listen(port, () => {
  console.log(`serving dist on ${String(port)}`);
});
