/**
 * Proposals for the ring's controls (30 November 2026, for Grégoire to choose from, `?fleches=1..10`; none or 0 is
 * the arrows and the counter as they are): animations (1 a rolling counter, 2 a track that follows the ring, 3 living
 * arrows), other looks (4 glass, 5 one capsule, 6 bare and editorial), other approaches (7 the neighbours' names,
 * 8 dots on an arc, 9 thumbnails, 10 arrows on the sides). Their looks are in `showcase.css`, under
 * `html[data-fleches]`; their markup and motions are here.
 */

/** The proposal asked for in the address, 0 for the controls as they are. */
export function controlsProposal(search: string): number {
  const asked = Number(new URLSearchParams(search).get('fleches') ?? '0');
  return Number.isInteger(asked) && asked >= 0 && asked <= 10 ? asked : 0;
}

export interface RingControls {
  /** The controls' markup, with `arrow` the arrows' icon and `label` their names. */
  markup(arrow: (way: 'prev' | 'next') => string, label: (way: 'prev' | 'next') => string): string;
  /** Wires the controls in `ui`; `select` brings a project in front. */
  mount(ui: HTMLElement, select: (i: number) => void): void;
  /** The selection goes to project `shown`, `way` projects from where it was (0: at once). */
  target(shown: number, way: number): void;
  /** The ring turned to `x` (in projects, counting past the last). */
  turn(x: number): void;
}

const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';
const pad = (i: number): string => String(i + 1).padStart(2, '0');

export function ringControls(proposal: number, titles: readonly string[]): RingControls {
  const n = titles.length;
  const total = String(n).padStart(2, '0');
  const html = document.documentElement;
  if (proposal > 0) html.dataset.fleches = String(proposal);
  let root: HTMLElement | null = null;
  let now: HTMLElement | null = null;
  let thumbs: HTMLElement[] = [];
  let light: HTMLElement | null = null;
  let names: { prev: HTMLElement | null; next: HTMLElement | null } = { prev: null, next: null };
  const wrap = (i: number): number => ((Math.round(i) % n) + n) % n;

  /** An arc's height at slot `i` (proposal 8): a shallow smile, like the ring's near half. */
  const arcY = (i: number): number => {
    const k = (i - (n - 1) / 2) / ((n - 1) / 2);
    return 10 * (1 - k * k);
  };
  const ARC_STEP = 22;

  function counter(): string {
    // Proposal 6: a big number and a small total; 8 and 9 show where the ring is instead.
    if (proposal === 8) {
      const dots = titles
        .map(
          (title, i) =>
            `<button type="button" class="showcase-dot" data-go="${String(i)}" aria-label="${title}" style="translate: ${String((i - (n - 1) / 2) * ARC_STEP)}px ${arcY(i).toFixed(1)}px"></button>`,
        )
        .join('');
      return `<span class="showcase-dots">${dots}<span class="showcase-light" aria-hidden="true"></span></span>`;
    }
    if (proposal === 9) {
      const covers = [...document.querySelectorAll<HTMLImageElement>('[data-project] a.card img')];
      const items = titles
        .map((title, i) => {
          const cover = covers[i];
          const src = cover?.src ?? '';
          return `<button type="button" class="showcase-thumb" data-go="${String(i)}" aria-label="${title}"><img src="${src}" alt="" /><span class="showcase-tip">${title}</span></button>`;
        })
        .join('');
      return `<span class="showcase-thumbs">${items}</span>`;
    }
    const track =
      proposal === 2
        ? '<span class="showcase-track" aria-hidden="true"><span class="showcase-bar"></span><span class="showcase-bar"></span></span>'
        : '';
    return `<span class="showcase-count" aria-hidden="true"><span class="now">01</span><span class="of"> / ${total}</span>${track}</span>`;
  }

  /** The arrow's icon leaves the way it points and comes back from the other side (proposals 1 and 3). */
  function shoot(way: number): void {
    const icon = root?.querySelector<SVGElement>(`[data-way="${way > 0 ? '1' : '-1'}"] svg`);
    if (!icon) return;
    const out = way > 0 ? 14 : -14;
    icon.animate(
      [
        { translate: '0 0', opacity: 1 },
        { translate: `${String(out)}px 0`, opacity: 0, offset: 0.4 },
        { translate: `${String(-out)}px 0`, opacity: 0, offset: 0.41 },
        { translate: '0 0', opacity: 1 },
      ],
      { duration: 460, easing: EASE },
    );
  }

  /** The counter's number rolls the way the ring turns (proposal 1), or blurs into the next one (proposal 3). */
  function swapNumber(shown: number, way: number): void {
    if (!now) return;
    const old = now.dataset.value ?? '01';
    const next = pad(shown);
    now.dataset.value = next;
    if (old === next || way === 0 || (proposal !== 1 && proposal !== 3)) {
      now.textContent = next;
      return;
    }
    now.innerHTML = `<span class="roll-in">${next}</span><span class="roll-out">${old}</span>`;
    const into = now.querySelector('.roll-in');
    const out = now.querySelector('.roll-out');
    const d = way > 0 ? 1 : -1;
    if (proposal === 1) {
      into?.animate([{ translate: `0 ${String(100 * d)}%` }, { translate: '0 0' }], { duration: 520, easing: EASE });
      out?.animate([{ translate: '0 0' }, { translate: `0 ${String(-100 * d)}%` }], {
        duration: 520,
        easing: EASE,
        fill: 'forwards',
      });
    } else {
      into?.animate(
        [
          { opacity: 0, filter: 'blur(4px)', translate: `${String(6 * d)}px 0` },
          { opacity: 1, filter: 'blur(0)', translate: '0 0' },
        ],
        { duration: 420, easing: EASE },
      );
      out?.animate(
        [
          { opacity: 1, filter: 'blur(0)', translate: '0 0' },
          { opacity: 0, filter: 'blur(4px)', translate: `${String(-6 * d)}px 0` },
        ],
        { duration: 300, easing: EASE, fill: 'forwards' },
      );
    }
  }

  /** The neighbours' names (proposals 7 and 10) change with a fade. */
  function rename(shown: number, way: number): void {
    for (const [side, element] of Object.entries(names)) {
      if (!element) continue;
      const title = titles[wrap(shown + (side === 'next' ? 1 : -1))] ?? '';
      if (element.textContent === title) continue;
      element.textContent = title;
      if (way !== 0)
        element.animate(
          [
            { opacity: 0, translate: `${String(way > 0 ? 8 : -8)}px 0` },
            { opacity: 1, translate: '0 0' },
          ],
          { duration: 420, easing: EASE },
        );
    }
  }

  return {
    markup(arrow, label) {
      const long = (way: 'prev' | 'next'): string =>
        proposal === 6
          ? `<svg class="arrow-long" width="46" height="18" viewBox="0 0 46 18" aria-hidden="true"><path d="${way === 'prev' ? 'M44 9H2M7.5 3.5L2 9l5.5 5.5' : 'M2 9h42M38.5 3.5L44 9l-5.5 5.5'}"/></svg>`
          : arrow(way);
      const rim =
        proposal === 3
          ? '<svg class="arrow-rim" viewBox="0 0 52 52" aria-hidden="true"><rect x="0.5" y="0.5" width="51" height="51" rx="15.5" pathLength="100"/></svg>'
          : '';
      const name = (way: 'prev' | 'next'): string =>
        proposal === 7 || proposal === 10 ? `<span class="showcase-name" data-name="${way}"></span>` : '';
      const button = (way: 'prev' | 'next'): string =>
        `<button type="button" class="showcase-arrow" data-way="${way === 'prev' ? '-1' : '1'}" aria-label="${label(way)}">${rim}${way === 'prev' ? long(way) + name(way) : name(way) + long(way)}</button>`;
      return `
    <div class="showcase-arrows">
      ${button('prev')}
      ${counter()}
      ${button('next')}
    </div>
    <p class="visually-hidden" aria-live="polite"></p>`;
    },
    mount(ui, select) {
      root = ui;
      now = ui.querySelector<HTMLElement>('.now');
      thumbs = [...ui.querySelectorAll<HTMLElement>('[data-go]')];
      light = ui.querySelector<HTMLElement>('.showcase-light');
      names = {
        prev: ui.querySelector<HTMLElement>('[data-name="prev"]'),
        next: ui.querySelector<HTMLElement>('[data-name="next"]'),
      };
      ui.addEventListener('click', (event) => {
        const go = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-go]') : null;
        if (!go) return;
        event.preventDefault();
        select(Number(go.dataset.go));
      });
    },
    target(shown, way) {
      swapNumber(shown, way);
      if ((proposal === 1 || proposal === 3) && way !== 0) shoot(way);
      rename(shown, way);
      thumbs.forEach((thumb, i) => thumb.classList.toggle('now', i === shown));
    },
    turn(x) {
      if (!root) return;
      if (proposal === 2) {
        // Two bars, one a whole track behind the other, so that the light passes from the last to the first.
        const at = ((x % n) + n) % n;
        root.querySelectorAll<HTMLElement>('.showcase-bar').forEach((bar, i) => {
          bar.style.translate = `${(((at - i * n) / n) * 100 * n).toFixed(2)}% 0`;
        });
      } else if (proposal === 8 && light) {
        // The light glides along the arc with the ring; past the last dot it fades out and comes back at the first.
        const at = ((x % n) + n) % n;
        const past = at > n - 1 ? at - (n - 1) : 0;
        const slot = past > 0 ? (past < 0.5 ? n - 1 + past : past - 1) : at;
        const fade = past > 0 ? Math.abs(past - 0.5) * 2 : 1;
        const lower = Math.floor(slot);
        const k = slot - lower;
        const y = arcY(lower) + (arcY(lower + 1) - arcY(lower)) * k;
        light.style.translate = `${((slot - (n - 1) / 2) * ARC_STEP).toFixed(2)}px ${y.toFixed(2)}px`;
        light.style.opacity = fade.toFixed(3);
      }
    },
  };
}
