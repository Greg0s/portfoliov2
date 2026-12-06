/**
 * Serves the built site (`dist/`) for the iPhone simulator, and writes what its pages report (`POST /report`, JSON)
 * to `reports/`, one file per report: what Safari plays, and how the planet showed (`.github/workflows/ios.yml`).
 * Usage: `node scripts/ios/serve.ts [port]`.
 */
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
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
  response.writeHead(200, { 'content-type': type, 'content-length': size, 'accept-ranges': 'bytes' });
  createReadStream(path).pipe(response);
}).listen(port, () => {
  console.log(`serving dist on ${String(port)}`);
});
