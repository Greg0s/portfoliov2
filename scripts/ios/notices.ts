/**
 * Prints a page's screenshots (`shots/<page>-<seconds>.jpg`, from scripts/ios/shot.js) as GitHub notices, in pieces:
 * a notice keeps 4096 characters, and a step shows 10 notices. Put together again from the run's check annotations.
 * Usage: `node scripts/ios/notices.ts <folder> <page> [part]`.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const [folder = 'shots', page = 'default', part = '0'] = process.argv.slice(2);
// One step shows 10 notices: step `part` prints pieces 10 × part to 10 × part + 9.
const first = Number(part) * 10;
const PIECE = 4000;
const files = existsSync(folder)
  ? readdirSync(folder).filter(
      (file) => file === `${page}.jpg` || (file.startsWith(`${page}-`) && file.endsWith('.jpg')),
    )
  : [];
for (const file of files) {
  const data = readFileSync(join(folder, file)).toString('base64');
  const count = Math.ceil(data.length / PIECE);
  for (let index = first; index < Math.min(count, first + 10); index += 1) {
    const piece = data.slice(index * PIECE, (index + 1) * PIECE);
    console.log(`::notice title=shot ${file.replace('.jpg', '')} ${String(index + 1)}/${String(count)}::${piece}`);
  }
}
