/**
 * A window of the office's screen, as Windows 11 draws it: rounded corners, a shadow, and the three buttons at the top
 * right (minimize, maximize, close). Some apps draw their own title bar (VS Code, Spotify, Discord, Notion...) and take
 * only the buttons; the others get the system's bar with their icon and title.
 */
import './window.css';
import { REACH } from '../reach';

/** `?ecran=4`: the width of a snapped window, on the 1280 px desktop. */
const SNAPPED = 1080;

export interface FrameOptions {
  /** The app, for the screen's window manager (`data-win`). */
  name: string;
  /** Left, top, width, height on the 1280 × 752 desktop (above the taskbar). */
  rect: readonly [number, number, number, number];
  theme: 'dark' | 'light';
  /** The system's title bar: its title (and the app's icon as an inline style). Without it, the app draws its own. */
  title?: string;
  icon?: string;
  /** The buttons' height (the app's own bar), 32 px by default. */
  bar?: number;
  /** Extra classes of the window. */
  className?: string;
}

const CONTROLS = `
  <span class="win-button" data-window="minimize"></span>
  <span class="win-button" data-window="maximize"></span>
  <span class="win-button" data-window="close"></span>
  <svg viewBox="0 0 138 32" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <path d="M18 16h10"></path>
    <rect x="64.5" y="11.5" width="9" height="9"></rect>
    <path d="M110 11.5l9 9M119 11.5l-9 9"></path>
  </svg>`;

export function frame(options: FrameOptions): { element: HTMLElement; body: HTMLElement } {
  const [left, top, full, height] = options.rect;
  // `?ecran=4`: maximized windows snap to the screen's part that shows at the usual formats.
  const width = REACH === 4 && full >= 1280 ? SNAPPED : full;
  const element = document.createElement('div');
  element.className = `win win-${options.theme}${options.className ? ` ${options.className}` : ''}`;
  element.dataset.win = options.name;
  Object.assign(element.style, {
    left: `${String(left)}px`,
    top: `${String(top)}px`,
    width: `${String(width)}px`,
    height: `${String(height)}px`,
  });
  element.style.setProperty('--bar', `${String(options.bar ?? 32)}px`);
  if (left <= 0 && top <= 0 && width >= 1280) element.classList.add('win-max');

  const controls = document.createElement('span');
  controls.className = 'win-controls';
  controls.innerHTML = CONTROLS;

  const body = document.createElement('div');
  body.className = 'win-body';
  if (options.title !== undefined) {
    const bar = document.createElement('div');
    bar.className = 'win-bar';
    const icon = document.createElement('span');
    icon.className = 'win-icon';
    if (options.icon) icon.setAttribute('style', options.icon);
    const title = document.createElement('span');
    title.className = 'win-title';
    title.textContent = options.title;
    bar.append(icon, title);
    element.append(bar);
    element.classList.add('win-system');
  }
  element.append(body, controls);
  return { element, body };
}

/** Escapes a text for `innerHTML`. */
export function escape(text: string): string {
  return text.replace(/[&<>"']/g, (char) => `&#${String(char.charCodeAt(0))};`);
}
