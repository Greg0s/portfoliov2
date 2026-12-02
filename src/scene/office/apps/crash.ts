/**
 * The PC gives up (office spec §6, « Les logiciels »): the blue screen after `rm -rf /*` in the terminal or with every app open at once,
 * its percentage counting up, then the black screen, the logo and the spinning dots, and the desktop back on another
 * wallpaper. The Start menu's « Restart » goes the same way without the blue screen. Only the screen changes: the office
 * around it stays as it is.
 */
import './crash.css';

export interface CrashOptions {
  locale: 'fr' | 'en';
  reason: 'rm' | 'overload' | 'restart';
  reduce: boolean;
  /** The Windows logo, as an inline style. */
  logo: string;
  /** Called in the dark: every app closes, the new wallpaper loads. */
  dark: () => Promise<void>;
}

const TEXT = {
  fr: {
    sorry:
      'Votre PC a rencontré un problème et doit redémarrer. Nous collectons simplement des informations relatives aux erreurs, puis nous allons redémarrer.',
    done: 'effectué',
    more: 'Pour plus d’informations sur ce problème et sur les correctifs possibles, visitez https://www.windows.com/stopcode',
    support: 'Si vous appelez un support technique, donnez-lui ces informations :',
    stop: 'Code d’arrêt :',
    restarting: 'Redémarrage',
  },
  en: {
    sorry:
      'Your PC ran into a problem and needs to restart. We’re just collecting some error info, and then we’ll restart for you.',
    done: 'complete',
    more: 'For more information about this issue and possible fixes, visit https://www.windows.com/stopcode',
    support: 'If you call a support person, give them this info:',
    stop: 'Stop code:',
    restarting: 'Restarting',
  },
};

const STOP_CODES = { rm: 'CRITICAL_PROCESS_DIED', overload: 'MEMORY_MANAGEMENT', restart: '' };

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** A QR code's look: its three corner squares and a seeded scatter of modules. */
function qr(): string {
  const size = 25;
  let seed = 7;
  const random = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const finder = (x: number, y: number): boolean => {
    const corners = [
      [0, 0],
      [size - 7, 0],
      [0, size - 7],
    ];
    return corners.some(([cx = 0, cy = 0]) => x >= cx - 1 && x <= cx + 7 && y >= cy - 1 && y <= cy + 7);
  };
  let rects = '';
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (!finder(x, y) && random() < 0.5) rects += `<rect x="${String(x)}" y="${String(y)}" width="1" height="1"/>`;
    }
  }
  for (const [cx, cy] of [
    [0, 0],
    [size - 7, 0],
    [0, size - 7],
  ] as const) {
    rects += `<path d="M${String(cx)} ${String(cy)}h7v7h-7z M${String(cx + 1)} ${String(cy + 1)}v5h5v-5z" fill-rule="evenodd"/>`;
    rects += `<rect x="${String(cx + 2)}" y="${String(cy + 2)}" width="3" height="3"/>`;
  }
  return `<svg class="bsod-qr" viewBox="-1 -1 ${String(size + 2)} ${String(size + 2)}" shape-rendering="crispEdges"><rect x="-1" y="-1" width="${String(size + 2)}" height="${String(size + 2)}" fill="#fff"/><g fill="#0078d7">${rects}</g></svg>`;
}

const SPINNER = `<span class="boot-spinner">${'<i></i>'.repeat(5)}</span>`;

export async function runCrash(desktop: HTMLElement, options: CrashOptions): Promise<void> {
  const text = TEXT[options.locale];
  const speed = options.reduce ? 0.4 : 1;
  const overlay = document.createElement('div');
  overlay.className = 'crash';
  desktop.append(overlay);

  if (options.reason !== 'restart') {
    overlay.classList.add('bsod');
    overlay.innerHTML = `
      <div class="bsod-face">:(</div>
      <p class="bsod-sorry">${text.sorry}</p>
      <p class="bsod-percent"><span data-percent>0</span>% ${text.done}</p>
      <div class="bsod-details">
        ${qr()}
        <div>
          <p>${text.more}</p>
          <p class="bsod-small">${text.support}<br />${text.stop} ${STOP_CODES[options.reason]}</p>
        </div>
      </div>`;
    const percent = overlay.querySelector('[data-percent]');
    // The percentage goes up by jumps, as Windows's does, to 100 in about 4 s.
    for (const value of [0, 12, 27, 38, 59, 71, 86, 100]) {
      if (percent) percent.textContent = String(value);
      await wait((value === 0 ? 900 : 480) * speed);
    }
    overlay.className = 'crash';
    overlay.innerHTML = '';
    await wait(500 * speed);
  } else {
    overlay.classList.add('restarting');
    overlay.innerHTML = `${SPINNER}<span class="restarting-text">${text.restarting}</span>`;
    await wait(1800 * speed);
    overlay.className = 'crash';
    overlay.innerHTML = '';
    await wait(400 * speed);
  }

  // In the dark: the apps close, the new wallpaper loads; then the logo and the dots.
  await options.dark();
  overlay.classList.add('boot');
  overlay.innerHTML = `<span class="boot-logo" style="${options.logo}"></span>${SPINNER}`;
  await wait(2400 * speed);
  overlay.classList.add('out');
  await wait(500);
  overlay.remove();
}
