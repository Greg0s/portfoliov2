/**
 * Windows Terminal on Ubuntu (office spec §6, « Les logiciels »): a bash prompt that takes the basic commands over a small fake home
 * (`ls`, `cd`, `cat`, `pwd`, `echo`, `clear`, `whoami`, `date`, `neofetch`, `history`...), opens the other apps
 * (`code .`, `explorer.exe .`, `spotify`) and hides a few jokes. `rm -rf /*` (or `/`) sends the PC to the blue screen.
 * The keys typed stay in the terminal: its input is a real one, which the journey's keys leave alone.
 */
import './terminal.css';
import { escape, frame } from './frame';
import type { AppName, MountApp } from './types';

interface Folder {
  [name: string]: Folder | string;
}

const TEXT = {
  fr: {
    host: 'bureau',
    welcome: 'Bienvenue sur Ubuntu 24.04.1 LTS (GNU/Linux 5.15.167.4-microsoft-standard-WSL2 x86_64)',
    hint: 'Tape « help » pour voir les commandes.',
    help: [
      'Commandes : ls, cd, pwd, cat, echo, clear, whoami, date, uname, neofetch, history,',
      '            tree, git status, code ., explorer.exe ., spotify, figma, blender, exit',
      'Et quelques autres, à toi de les trouver.',
    ],
    notFound: (command: string) => `${command} : commande introuvable`,
    noFile: (command: string, path: string) => `${command}: ${path}: Aucun fichier ou dossier de ce type`,
    isDir: (path: string) => `cat: ${path}: est un dossier`,
    notDir: (path: string) => `cd: ${path}: N’est pas un dossier`,
    sudo: 'greg n’apparaît pas dans le fichier sudoers. Cet incident sera signalé.',
    rmDir: (path: string) => `rm: impossible de supprimer '${path}': est un dossier`,
    git: [
      'Sur la branche main',
      "Votre branche est à jour avec 'origin/main'.",
      '',
      'rien à valider, la copie de travail est propre',
    ],
    vim: 'Bonne idée. Mais personne n’a jamais su en sortir : on va éviter.',
    coffee: 'Erreur 418 : je suis une théière.',
    hello: 'Salut ! Le contact est juste à côté, pour un vrai bonjour.',
    files: {
      projects: 'projets',
      pictures: 'images',
      wallpapers: 'fonds-ecran',
      frame: 'cadre',
      readme: [
        '# Grégoire Tinnes',
        '',
        'Développeur front-end et créatif : interfaces, 3D et images.',
        'Ce bureau est le mien, ou presque. Fais comme chez toi.',
      ],
      todo: [
        '- [x] Construire le portfolio',
        '- [x] Mettre un terminal dans le portfolio',
        '- [ ] Arrêter d’ajouter des easter eggs',
      ],
      secret: 'Il n’y a pas de secret. Ou alors il est très bien caché.',
    },
    neofetch: {
      host: 'Bureau de Grégoire',
      uptime: 'depuis ce matin',
      cpu: 'Café (beaucoup)',
      memory: 'Assez pour 12 logiciels. Pas 13.',
    },
  },
  en: {
    host: 'desk',
    welcome: 'Welcome to Ubuntu 24.04.1 LTS (GNU/Linux 5.15.167.4-microsoft-standard-WSL2 x86_64)',
    hint: 'Type "help" to see the commands.',
    help: [
      'Commands: ls, cd, pwd, cat, echo, clear, whoami, date, uname, neofetch, history,',
      '          tree, git status, code ., explorer.exe ., spotify, figma, blender, exit',
      'And a few more, for you to find.',
    ],
    notFound: (command: string) => `${command}: command not found`,
    noFile: (command: string, path: string) => `${command}: ${path}: No such file or directory`,
    isDir: (path: string) => `cat: ${path}: Is a directory`,
    notDir: (path: string) => `cd: ${path}: Not a directory`,
    sudo: 'greg is not in the sudoers file. This incident will be reported.',
    rmDir: (path: string) => `rm: cannot remove '${path}': Is a directory`,
    git: [
      'On branch main',
      "Your branch is up to date with 'origin/main'.",
      '',
      'nothing to commit, working tree clean',
    ],
    vim: 'Good idea. But nobody ever found the way out: let’s not.',
    coffee: 'Error 418: I’m a teapot.',
    hello: 'Hi! The contact is right next to this, for a real hello.',
    files: {
      projects: 'projects',
      pictures: 'pictures',
      wallpapers: 'wallpapers',
      frame: 'frame',
      readme: [
        '# Grégoire Tinnes',
        '',
        'Front-end and creative developer: interfaces, 3D and pictures.',
        'This desk is mine, almost. Make yourself at home.',
      ],
      todo: ['- [x] Build the portfolio', '- [x] Put a terminal in the portfolio', '- [ ] Stop adding easter eggs'],
      secret: 'There is no secret. Or it is very well hidden.',
    },
    neofetch: {
      host: 'Grégoire’s desk',
      uptime: 'since this morning',
      cpu: 'Coffee (a lot)',
      memory: 'Enough for 12 apps. Not 13.',
    },
  },
};

/** The commands that open an app. */
const OPENERS: Record<string, AppName> = {
  code: 'code',
  'explorer.exe': 'explorer',
  explorer: 'explorer',
  spotify: 'spotify',
  figma: 'figma',
  blender: 'blender',
  discord: 'discord',
  notion: 'notion',
  lightroom: 'lightroom',
};

const NEOFETCH_ART = [
  '        .-"""-.       ',
  "      .'  *    '.     ",
  '     /   .   *   \\    ',
  '    ;  *     .    ;   ',
  '    |    .  *     |   ',
  '    ;  .    *   . ;   ',
  '     \\   *    .  /    ',
  "      '.  .  * .'     ",
  "        '-...-'       ",
  '   ~~~~~~~~~~~~~~~~   ',
  '                      ',
];

export const mount: MountApp = (context) => {
  const text = TEXT[context.locale];
  const files = text.files;
  const user = 'greg';
  const home = `/home/${user}`;
  const { element, body } = frame({
    name: 'terminal',
    rect: [210, 110, 820, 500],
    theme: 'dark',
    bar: 40,
    className: 'term',
  });
  body.innerHTML = `
    <div class="term-tabs">
      <span class="term-tab"><span class="term-tab-icon"></span>${user}@${text.host}: ~<span class="term-x">×</span></span>
      <span class="term-plus">+</span><span class="term-plus">⌄</span>
    </div>
    <div class="term-screen" data-term-screen>
      <div class="term-lines" data-term-lines></div>
      <div class="term-line"><span data-term-prompt></span><span data-term-typed></span><span class="term-caret"></span><span data-term-after></span></div>
    </div>
    <input class="term-input" data-term-input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Terminal" />`;
  const screen = body.querySelector<HTMLElement>('[data-term-screen]');
  const lines = body.querySelector<HTMLElement>('[data-term-lines]');
  const promptNode = body.querySelector<HTMLElement>('[data-term-prompt]');
  const typed = body.querySelector<HTMLElement>('[data-term-typed]');
  const after = body.querySelector<HTMLElement>('[data-term-after]');
  const input = body.querySelector<HTMLInputElement>('[data-term-input]');

  // ---- The fake home: what `ls`, `cd` and `cat` walk through.
  const root: Folder = {
    home: {
      [user]: {
        [files.projects]: {
          'portfolio-v2': {
            'README.md': files.readme.join('\n'),
            src: {},
            'package.json': '{ "name": "portfolio-v2" }',
          },
          lyrix: {},
          'what-we-play': {},
          'sncf-wrapped': {},
        },
        [files.pictures]: {
          [files.wallpapers]: Object.fromEntries(context.wallpapers.map((photo) => [photo.name, '\u0000'])),
          [files.frame]: Object.fromEntries(context.frame.map((photo) => [photo.name, '\u0000'])),
        },
        'README.md': files.readme.join('\n'),
        'todo.md': files.todo.join('\n'),
        '.secret': files.secret,
        '.bashrc': 'alias ll="ls -la"',
      },
    },
    etc: { hostname: text.host },
    usr: { bin: {} },
    tmp: {},
  };
  let cwd = home;
  const history: string[] = [];
  let browsing = -1;

  const resolve = (path: string): string => {
    const full = path.startsWith('/') ? path : path.startsWith('~') ? home + path.slice(1) : `${cwd}/${path}`;
    const parts: string[] = [];
    for (const part of full.split('/')) {
      if (!part || part === '.') continue;
      if (part === '..') parts.pop();
      else parts.push(part);
    }
    return `/${parts.join('/')}`;
  };
  const nodeAt = (path: string): Folder | string | undefined => {
    let node: Folder | string = root;
    for (const part of path.split('/').filter(Boolean)) {
      if (typeof node === 'string') return undefined;
      const next: Folder | string | undefined = node[part];
      if (next === undefined) return undefined;
      node = next;
    }
    return node;
  };
  const pretty = (path: string): string => (path.startsWith(home) ? `~${path.slice(home.length)}` : path);

  const prompt = (): string =>
    `<span class="term-user">${user}@${text.host}</span>:<span class="term-path">${escape(pretty(cwd))}</span>$ `;
  const print = (html: string): void => {
    const line = document.createElement('div');
    line.className = 'term-line';
    line.innerHTML = html || ' ';
    lines?.append(line);
    // A long session keeps its last 200 lines.
    while (lines && lines.childElementCount > 200) lines.firstElementChild?.remove();
  };
  const say = (message: string): void => {
    print(escape(message));
  };
  const listing = (folder: Folder, all: boolean): string =>
    Object.keys(folder)
      .filter((name) => all || !name.startsWith('.'))
      .sort()
      .map((name) => {
        const isFolder = typeof folder[name] !== 'string';
        return isFolder ? `<span class="term-dir">${escape(name)}</span>` : escape(name);
      })
      .join('  ');
  const tree = (folder: Folder, prefix: string): void => {
    const names = Object.keys(folder)
      .filter((name) => !name.startsWith('.'))
      .sort();
    names.forEach((name, index) => {
      const isLast = index === names.length - 1;
      const child = folder[name];
      const label = typeof child === 'string' ? escape(name) : `<span class="term-dir">${escape(name)}</span>`;
      print(`${escape(prefix)}${isLast ? '└── ' : '├── '}${label}`);
      if (child !== undefined && typeof child !== 'string') tree(child, `${prefix}${isLast ? '    ' : '│   '}`);
    });
  };

  const render = (): void => {
    if (!input) return;
    const value = input.value;
    const at = input.selectionStart ?? value.length;
    if (typed) typed.textContent = value.slice(0, at);
    if (after) after.textContent = value.slice(at);
    if (screen) screen.scrollTop = screen.scrollHeight;
  };
  const refreshPrompt = (): void => {
    if (promptNode) promptNode.innerHTML = prompt();
  };

  const isWipe = (words: string[]): boolean => {
    const args = words[0] === 'sudo' ? words.slice(1) : words;
    if (args[0] !== 'rm') return false;
    const flags = args.filter((word) => word.startsWith('-')).join('');
    const targets = args.slice(1).filter((word) => !word.startsWith('-'));
    return /r|R/.test(flags) && flags.includes('f') && targets.some((target) => target === '/' || target === '/*');
  };

  const run = (line: string): void => {
    print(prompt() + escape(line));
    const command = line.trim();
    if (!command) return;
    history.push(command);
    const words = command.split(/\s+/);
    const [name = '', ...args] = words;
    if (isWipe(words)) {
      input?.blur();
      context.crash('rm');
      return;
    }
    switch (name) {
      case 'help':
        text.help.forEach(say);
        break;
      case 'ls':
      case 'll':
      case 'dir': {
        const shouldListAll = name === 'll' || args.some((arg) => arg.startsWith('-') && arg.includes('a'));
        const path = resolve(args.find((arg) => !arg.startsWith('-')) ?? '.');
        const node = nodeAt(path);
        if (node === undefined) say(text.noFile('ls', args.find((arg) => !arg.startsWith('-')) ?? path));
        else if (typeof node === 'string') say(path.split('/').at(-1) ?? '');
        else print(listing(node, shouldListAll));
        break;
      }
      case 'cd': {
        const target = args[0] ?? '~';
        const path = resolve(target === '-' ? '~' : target);
        const node = nodeAt(path);
        if (node === undefined) say(text.noFile('cd', target));
        else if (typeof node === 'string') say(text.notDir(target));
        else cwd = path;
        refreshPrompt();
        break;
      }
      case 'pwd':
        say(cwd);
        break;
      case 'cat':
      case 'less':
      case 'more': {
        if (!args[0]) break;
        const node = nodeAt(resolve(args[0]));
        if (node === undefined) say(text.noFile(name, args[0]));
        else if (typeof node !== 'string') say(text.isDir(args[0]));
        else if (node === '\u0000') say('����JFIF��C��');
        else node.split('\n').forEach(say);
        break;
      }
      case 'tree':
        print('<span class="term-dir">.</span>');
        {
          const node = nodeAt(cwd);
          if (node && typeof node !== 'string') tree(node, '');
        }
        break;
      case 'echo':
        say(args.join(' ').replace(/^["']|["']$/g, ''));
        break;
      case 'clear':
      case 'cls':
        if (lines) lines.innerHTML = '';
        break;
      case 'whoami':
        say(user);
        break;
      case 'hostname':
        say(text.host);
        break;
      case 'date':
        say(new Date().toString());
        break;
      case 'uname':
        say(args.includes('-a') ? `Linux ${text.host} 5.15.167.4-microsoft-standard-WSL2 x86_64 GNU/Linux` : 'Linux');
        break;
      case 'history':
        history.forEach((entry, index) => {
          say(`${String(index + 1).padStart(5)}  ${entry}`);
        });
        break;
      case 'neofetch':
      case 'fastfetch': {
        const info = [
          `<span class="term-user">${user}@${text.host}</span>`,
          '-----------',
          `<b>OS</b>: Ubuntu 24.04.1 LTS on Windows 11 x86_64`,
          `<b>Host</b>: ${escape(text.neofetch.host)}`,
          `<b>Uptime</b>: ${escape(text.neofetch.uptime)}`,
          `<b>Shell</b>: bash 5.2.21`,
          `<b>Terminal</b>: Windows Terminal`,
          `<b>CPU</b>: ${escape(text.neofetch.cpu)}`,
          `<b>Memory</b>: ${escape(text.neofetch.memory)}`,
          '',
          '<span class="term-swatch">███</span><span class="term-swatch s2">███</span><span class="term-swatch s3">███</span><span class="term-swatch s4">███</span><span class="term-swatch s5">███</span>',
        ];
        NEOFETCH_ART.forEach((art, index) => {
          print(`<span class="term-art">${escape(art)}</span>${info[index] ?? ''}`);
        });
        break;
      }
      case 'sudo':
        say(`[sudo] password for ${user}: `);
        say(text.sudo);
        break;
      case 'rm': {
        const targets = args.filter((arg) => !arg.startsWith('-'));
        const isRecursive = args.some((arg) => arg.startsWith('-') && /r|R/.test(arg));
        for (const target of targets) {
          const path = resolve(target);
          const parent = nodeAt(path.split('/').slice(0, -1).join('/') || '/');
          const leaf = path.split('/').at(-1) ?? '';
          const node = nodeAt(path);
          if (node === undefined || !parent || typeof parent === 'string') say(text.noFile('rm', target));
          else if (typeof node !== 'string' && !isRecursive) say(text.rmDir(target));
          else {
            // Gone from the fake home, as rm would do.
            Reflect.deleteProperty(parent, leaf);
            if (cwd.startsWith(path)) cwd = path.split('/').slice(0, -1).join('/') || '/';
          }
        }
        refreshPrompt();
        break;
      }
      case 'git':
        if (args[0] === 'status') text.git.forEach(say);
        else if (args[0] === 'log')
          [
            '<span class="term-yellow">commit 5f3a9c1</span> (HEAD -> main, origin/main)',
            'Author: Grégoire Tinnes',
            '',
            '    ✨ feat(office): open every app of the taskbar',
          ].forEach(print);
        else say(`git: '${args[0] ?? ''}' ...`);
        break;
      case 'vim':
      case 'vi':
      case 'nano':
      case 'emacs':
        say(text.vim);
        break;
      case 'coffee':
      case 'brew':
        say(text.coffee);
        break;
      case 'hello':
      case 'hi':
      case 'bonjour':
      case 'salut':
        say(text.hello);
        break;
      case 'exit':
      case 'logout':
        context.close();
        break;
      default: {
        const app = OPENERS[name];
        if (app) context.open(app);
        else say(text.notFound(name));
      }
    }
  };

  // Tab completes a file or a folder's name, as bash does when one name fits.
  const complete = (): void => {
    if (!input) return;
    const value = input.value;
    const words = value.split(' ');
    const last = words.at(-1) ?? '';
    const slash = last.lastIndexOf('/');
    const dir = slash >= 0 ? last.slice(0, slash + 1) : '';
    const start = last.slice(slash + 1);
    const node = nodeAt(resolve(dir || '.'));
    if (!node || typeof node === 'string') return;
    const matches = Object.keys(node).filter(
      (name) => name.startsWith(start) && (start.startsWith('.') || !name.startsWith('.')),
    );
    if (matches.length !== 1) return;
    const match = matches[0] ?? '';
    words[words.length - 1] = dir + match + (typeof node[match] === 'string' ? ' ' : '/');
    input.value = words.join(' ');
  };

  input?.addEventListener('keydown', (event) => {
    const field = event.currentTarget as HTMLInputElement;
    if (event.key === 'Enter') {
      event.preventDefault();
      const value = field.value;
      field.value = '';
      browsing = -1;
      run(value);
    } else if (event.key === 'Tab') {
      event.preventDefault();
      complete();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      if (!history.length) return;
      if (event.key === 'ArrowUp') browsing = browsing < 0 ? history.length - 1 : Math.max(0, browsing - 1);
      else browsing = browsing < 0 ? -1 : browsing + 1;
      if (browsing >= history.length) browsing = -1;
      field.value = browsing < 0 ? '' : (history[browsing] ?? '');
    } else if (event.key === 'l' && event.ctrlKey) {
      event.preventDefault();
      if (lines) lines.innerHTML = '';
    } else if (event.key === 'c' && event.ctrlKey && field.selectionStart === field.selectionEnd) {
      event.preventDefault();
      print(`${prompt()}${escape(field.value)}^C`);
      field.value = '';
    }
    // The page's own keys (the journey's arrows and space) stay out of the terminal.
    event.stopPropagation();
    requestAnimationFrame(render);
  });
  input?.addEventListener('input', render);
  const focusInput = (): void => {
    input?.focus({ preventScroll: true });
    element.classList.add('term-focused');
  };
  input?.addEventListener('blur', () => {
    element.classList.remove('term-focused');
  });
  element.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('[data-window]')) return;
    focusInput();
  });

  say(text.welcome);
  print('');
  say(text.hint);
  print('');
  refreshPrompt();
  render();

  return {
    element,
    focus: () => {
      // Once it has grown from its icon, the keys go to it.
      setTimeout(focusInput, 60);
    },
    hide: () => {
      input?.blur();
    },
    dispose: () => {
      input?.blur();
    },
  };
};
