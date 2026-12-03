/**
 * The apps of the office's screen (office spec §6, « Les logiciels »): each one is its own module, loaded on the first click of its icon
 * in the taskbar (or on its hover, ahead), so that none of them weighs on the office before the visitor wants it.
 */

/** The taskbar's apps that open a window of their own, Firefox and Thunderbird aside; `photos` opens from the others. */
export type AppName =
  | 'start'
  | 'explorer'
  | 'code'
  | 'figma'
  | 'blender'
  | 'spotify'
  | 'lightroom'
  | 'notion'
  | 'terminal'
  | 'discord'
  | 'photos';

/** One of Grégoire's photos, as the Explorer, Lightroom and Photos show it. */
export interface Photo {
  /** Its file name on the fake PC. */
  name: string;
  thumb: string;
  full: string;
  width: number;
  height: number;
  title?: string;
  place?: string;
  year?: number;
}

export interface AppContext {
  locale: 'fr' | 'en';
  /** A file of `public/`, under the site's base path. */
  asset(path: string): string;
  /** An icon of the taskbar's strip, as an inline style, at this size. */
  icon(index: number, size: number): string;
  /** Grégoire's photos: his wallpapers and the desk frame's pictures. */
  wallpapers: Photo[];
  frame: Photo[];
  /** Puts this picture on the desktop. */
  setWallpaper(src: string): void;
  /** Opens another app (Photos on a picture, an app from the Start menu). */
  open(name: AppName | 'firefox' | 'mail', argument?: unknown): void;
  /** Closes this app's own window. */
  close(): void;
  /** The blue screen, then the PC restarts on another wallpaper. */
  crash(reason: 'rm' | 'overload'): void;
  /** Restarts the PC from the Start menu, without the blue screen. */
  restart(): void;
}

export interface AppWindow {
  element: HTMLElement;
  /** The window comes to the front, or is opened again on another subject (Photos on another picture). */
  focus?(argument?: unknown): void;
  /** The window leaves the screen (minimized or behind the desktop). */
  hide?(): void;
  dispose?(): void;
}

export type MountApp = (context: AppContext, argument?: unknown) => AppWindow;

export interface AppModule {
  mount: MountApp;
}
