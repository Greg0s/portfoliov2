import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { preloadModules } from '../../src/integrations/module-preload';

describe('module preload', () => {
  const dist = mkdtempSync(join(tmpdir(), 'dist-'));
  const write = (name: string, code: string): void => {
    writeFileSync(join(dist, '_astro', name), code);
  };
  const page = (script: string): string =>
    `<html><head><title>x</title></head><body><script type="module" src="/base/_astro/${script}"></script></body></html>`;

  beforeAll(() => {
    mkdirSync(join(dist, '_astro'));
    write('Base.astro_1.js', 'import{a}from"./shared.js";import("./later.js");a();');
    write('Home.astro_1.js', 'import{a}from"./shared.js";import("./journey.x1.js").then(a);');
    write('shared.js', 'export const a=()=>{};');
    write('later.js', '');
    write('journey.x1.js', 'import{a}from"./shared.js";import"./deep.js";');
    write('deep.js', '');
  });
  afterAll(() => {
    rmSync(dist, { recursive: true });
  });

  it("names what a page's scripts import, and nothing they ask for later", () => {
    expect(preloadModules(page('Base.astro_1.js'), dist, '/base/')).toContain(
      '<title>x</title><link rel="modulepreload" href="/base/_astro/shared.js"></head>',
    );
  });

  it('adds the journey on the home, unless the visitor reduces motion', () => {
    const media = 'media="(prefers-reduced-motion: no-preference)"';
    expect(preloadModules(page('Home.astro_1.js'), dist, '/base/')).toContain(
      '<link rel="modulepreload" href="/base/_astro/shared.js">' +
        `<link rel="modulepreload" href="/base/_astro/journey.x1.js" ${media}>` +
        `<link rel="modulepreload" href="/base/_astro/deep.js" ${media}></head>`,
    );
  });

  it('fails the build when the home no longer imports the journey', () => {
    write('Home.astro_2.js', '');
    expect(() => preloadModules(page('Home.astro_2.js'), dist, '/base/')).toThrow('no longer imports the journey');
  });
});
