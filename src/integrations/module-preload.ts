/**
 * Names in each built page the modules its scripts import (`<link rel="modulepreload">`), so that the browser asks for
 * all of them at once: it only finds a module's imports once that module has come, a round trip later. On the home, the
 * journey too, which its script asks for as soon as it runs and the opening waits for in the dark
 * (`src/scene/journey/home.ts`), except with "reduce motion", which shows the list.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { staticGraph } from '../lib/module-graph';

const HOME_SCRIPT = 'Home.astro_';

/** The journey's module, as the home's script asks for it. */
function journeyOf(homeScript: string): string {
  const specifier = /\bimport\(["'`](\.\/journey\.[^"'`]+)["'`]\)/.exec(readFileSync(homeScript, 'utf8'))?.[1];
  if (!specifier) throw new Error('The home no longer imports the journey: nothing to preload.');
  return resolve(dirname(homeScript), specifier);
}

/** The page with its modules named at the end of its head, or as it is when its scripts import none. */
export function preloadModules(html: string, dist: string, base: string): string {
  const scripts = [...html.matchAll(/<script\b[^>]*\btype="module"[^>]*\bsrc="([^"]+)"/g)]
    .map((match) => match[1] ?? '')
    .filter((src) => src.startsWith(base))
    .map((src) => join(dist, src.slice(base.length)));
  const named = new Set(scripts);
  const links: string[] = [];
  const add = (entry: string, media = ''): void => {
    for (const file of staticGraph(entry)) {
      if (named.has(file)) continue;
      named.add(file);
      links.push(`<link rel="modulepreload" href="${base}${relative(dist, file).replaceAll('\\', '/')}"${media}>`);
    }
  };
  for (const script of scripts) add(script);
  const home = scripts.find((script) => basename(script).startsWith(HOME_SCRIPT));
  if (home) add(journeyOf(home), ' media="(prefers-reduced-motion: no-preference)"');
  return html.replace('</head>', () => `${links.join('')}</head>`);
}

export default function modulePreload(): AstroIntegration {
  let base = '/';
  return {
    name: 'module-preload',
    hooks: {
      'astro:config:done': ({ config }) => {
        base = config.base.endsWith('/') ? config.base : `${config.base}/`;
      },
      'astro:build:done': ({ dir, logger }) => {
        const dist = fileURLToPath(dir);
        // The old site's addresses are folders named like pages (`about.html/`).
        const pages = readdirSync(dist, { recursive: true, withFileTypes: true })
          .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
          .map((entry) => join(entry.parentPath, entry.name));
        for (const page of pages) writeFileSync(page, preloadModules(readFileSync(page, 'utf8'), dist, base));
        logger.info(`Modules named in ${String(pages.length)} page(s).`);
      },
    },
  };
}
