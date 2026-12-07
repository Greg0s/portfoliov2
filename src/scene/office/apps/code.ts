/**
 * VS Code (office spec §6, « Les logiciels ») on the portfolio's own code: the very file that runs this screen, highlighted as the
 * Dark Modern theme does, and scrolled with the wheel. The source comes with the module, which loads on demand.
 */
import './code.css';
import source from '../screen.ts?raw';
import { escape, frame } from './frame';
import type { MountApp } from './types';

const TEXT = {
  fr: {
    menu: ['Fichier', 'Edition', 'Sélection', 'Affichage', 'Atteindre', 'Exécuter', 'Terminal', 'Aide'],
    explorer: 'EXPLORATEUR',
    position: (line: number) => `Ln ${String(line)}, Col 5`,
    spaces: 'Espaces : 2',
  },
  en: {
    menu: ['File', 'Edit', 'Selection', 'View', 'Go', 'Run', 'Terminal', 'Help'],
    explorer: 'EXPLORER',
    position: (line: number) => `Ln ${String(line)}, Col 5`,
    spaces: 'Spaces: 2',
  },
};

const KEYWORDS = new Set(
  'const let var function new typeof instanceof async void type interface extends class this'.split(' '),
);
const CONTROL = new Set(
  'import export from return if else for of in while switch case break default await as try catch finally throw'.split(
    ' ',
  ),
);
const LITERALS = new Set(['true', 'false', 'null', 'undefined']);

/** A small TypeScript highlighter: comments, strings, keywords, numbers, types and calls. */
function highlight(code: string): string[] {
  const pattern =
    /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|\b(\d[\d_.]*)\b|([A-Za-z_$][\w$]*)(\s*\()?|(\n)/g;
  const lines: string[] = [''];
  const push = (text: string, kind: string): void => {
    text.split('\n').forEach((part, index) => {
      if (index > 0) lines.push('');
      if (!part) return;
      const html = escape(part);
      lines[lines.length - 1] = (lines.at(-1) ?? '') + (kind ? `<span class="vs-${kind}">${html}</span>` : html);
    });
  };
  let last = 0;
  for (const match of code.matchAll(pattern)) {
    const index = match.index;
    if (index > last) push(code.slice(last, index), '');
    const [whole, comment, string, number, word, call] = match;
    if (comment) push(comment, 'comment');
    else if (string) push(string, 'string');
    else if (number) push(number, 'number');
    else if (word) {
      const kind = CONTROL.has(word)
        ? 'control'
        : KEYWORDS.has(word)
          ? 'keyword'
          : LITERALS.has(word)
            ? 'literal'
            : call
              ? 'call'
              : /^[A-Z]/.test(word)
                ? word === word.toUpperCase() && word.length > 1
                  ? 'const'
                  : 'type'
                : 'name';
      push(word, kind);
      if (call) push(call, '');
    } else push(whole, '');
    last = index + whole.length;
  }
  push(code.slice(last), '');
  return lines;
}

const TREE: [number, string, string, boolean?][] = [
  [0, 'folder', 'src'],
  [1, 'folder', 'components'],
  [1, 'folder', 'scene'],
  [2, 'folder', 'journey'],
  [2, 'folder', 'office'],
  [3, 'folder', 'apps'],
  [3, 'ts', 'cartels.ts'],
  [3, 'ts', 'screen.ts', true],
  [3, 'ts', 'view.ts'],
  [2, 'folder', 'planet'],
  [1, 'folder', 'styles'],
  [0, 'folder', 'tests'],
  [0, 'json', 'package.json'],
  [0, 'md', 'README.md'],
];

export const mount: MountApp = (context) => {
  const text = TEXT[context.locale];
  const { element, body } = frame({
    name: 'code',
    rect: [0, 0, 1280, 752],
    theme: 'dark',
    bar: 35,
    className: 'vs',
  });
  const clean = source.replace(/\r/g, '');
  const lines = highlight(clean);
  // Opened in the middle of the file, on code rather than its opening comments (Grégoire's note of 3 December 2026):
  // the window manager's `launch`, a few lines below the top.
  const anchor = Math.max(
    0,
    clean.split('\n').findIndex((line) => line.includes('async function launch(')),
  );
  const cursor = anchor + 3;
  const tree = TREE.map(
    ([depth, kind, name, active]) =>
      `<span class="vs-file${active ? ' active' : ''}" style="padding-left:${String(14 + depth * 12)}px"><i class="vs-ico-${kind}">${kind === 'folder' ? '›' : kind === 'ts' ? 'TS' : kind === 'json' ? '{}' : 'M↓'}</i>${escape(name)}</span>`,
  ).join('');
  body.innerHTML = `
    <div class="vs-title">
      <span class="vs-logo"></span>
      ${text.menu.map((item) => `<span>${item}</span>`).join('')}
      <span class="vs-command">‹ ›&nbsp;&nbsp;⌕ portfoliov2</span>
    </div>
    <div class="vs-main">
      <div class="vs-activity"><i class="on">⧉</i><i>⌕</i><i>⑂</i><i>▷</i><i>⊞</i></div>
      <div class="vs-side">
        <div class="vs-side-title">${text.explorer}<span>⋯</span></div>
        <div class="vs-side-root">⌄ PORTFOLIOV2</div>
        ${tree}
      </div>
      <div class="vs-editor">
        <div class="vs-tabs">
          <span class="vs-tab active"><i class="vs-ico-ts">TS</i>screen.ts<b>×</b></span>
          <span class="vs-tab"><i class="vs-ico-astro">A</i>Screen.astro</span>
          <span class="vs-tab"><i class="vs-ico-ts">TS</i>terminal.ts</span>
        </div>
        <div class="vs-crumbs">src › scene › office › <i class="vs-ico-ts">TS</i> screen.ts › …</div>
        <div class="vs-code">
          <div class="vs-gutter">${lines.map((_, index) => `<span>${String(index + 1)}</span>`).join('')}</div>
          <pre class="vs-lines">${lines.map((line, index) => `<span class="vs-line${index === cursor ? ' current' : ''}">${line || ' '}</span>`).join('')}</pre>
        </div>
      </div>
    </div>
    <div class="vs-status">
      <span class="vs-remote">⋊</span><span>⑂ main</span><span>⊗ 0 ⚠ 0</span>
      <span class="grow"></span>
      <span>${text.position(cursor + 1)}</span><span>${text.spaces}</span><span>UTF-8</span><span>LF</span><span>{ } TypeScript</span>
    </div>`;
  const logo = body.querySelector<HTMLElement>('.vs-logo');
  logo?.setAttribute('style', context.icon(2, 16));
  const scroller = body.querySelector<HTMLElement>('.vs-code');
  let isPlaced = false;
  return {
    element,
    // Once on the screen (a detached element keeps no scroll), the first time only: then the visitor scrolls.
    focus: () => {
      if (isPlaced || !scroller) return;
      isPlaced = true;
      // 19 px a line (`code.css`).
      scroller.scrollTop = Math.max(0, anchor - 6) * 19;
    },
  };
};
