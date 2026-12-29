/** The built site's JavaScript modules and what they import, read in the files of `dist/`. */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

/** A module and everything it imports statically: what the browser loads before it runs. */
export function staticGraph(entry: string, seen = new Set<string>()): Set<string> {
  if (seen.has(entry) || !existsSync(entry)) return seen;
  seen.add(entry);
  const code = readFileSync(entry, 'utf8');
  // Static `import … from "./x.js"` and `import "./x.js"`; dynamic `import("…")` is deferred and left out.
  for (const match of code.matchAll(/\bimport\s*(?:[^"'()]*?\bfrom\s*)?["'](\.{1,2}\/[^"']+)["']/g)) {
    const specifier = match[1];
    if (specifier) staticGraph(resolve(dirname(entry), specifier), seen);
  }
  return seen;
}
