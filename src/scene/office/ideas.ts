/**
 * Proposals for the office's look at no cost per frame, behind `?idees=1,2,…` (none is on by default): each changes
 * only values, textures drawn once, or a few quads that reuse the halos' program.
 *  1. the screen's glow on the desk, cooler and stronger;
 *  2. the window's glass, a faint veil with the lamp mirrored in it;
 *  3. a livelier town, more windows and street lamps lit;
 *  4. a third moment, the night, for late visitors: a dark sky, the town lit up, the lamp alone in the room.
 */
import {
  AddEquation,
  CustomBlending,
  DstAlphaFactor,
  DstColorFactor,
  Group,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  OneFactor,
  PlaneGeometry,
  ReverseSubtractEquation,
  Vector3,
  ZeroFactor,
  type CanvasTexture,
} from 'three';
import { canvasTexture, LAYERS, ROOM } from './common';
import { makeCamera } from './framings';
import type { OfficeMoment } from './moments';
import type { Desk } from './objects';

const query = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('idees') ?? '');
const chosen = new Set(query.split(',').filter(Boolean));

export const idea = (n: number): boolean => chosen.has(String(n));

/** Idea 3: more of the town lit at nightfall (the dawn a little too). */
export function livelier(m: OfficeMoment): OfficeMoment {
  if (!idea(3)) return m;
  return {
    ...m,
    city: { ...m.city, lit: m.city.lit * 1.6, litGlow: m.city.litGlow * 1.25, lamps: m.city.lamps * 1.4 },
  };
}

/** Idea 4: the night, in place of the dusk. */
const NIGHT: OfficeMoment = {
  sky: ['#04060e', '#0a0f24', '#121a3c', '#1d2552', '#2b3366'],
  glow: { azimuth: -9.5, color: '#8ea2ff', strength: 0.25 },
  city: {
    hemi: ['#4a5a96', '#0b0b16', 0.55],
    sun: ['#8a9cff', 0.12],
    fill: ['#5868b0', 0.22],
    lit: 0.5,
    litGlow: 1.35,
    lamps: 4.6,
    fog: '#232a4c',
    hills: '#262b4a',
  },
  room: {
    hemi: ['#46508a', '#120f16', 0.22],
    window: ['#6474c0', 1.3],
    bounce: ['#8a88b0', 0.55],
    lamp: ['#ffae60', 9],
    screen: ['#b4c4ff', 2.4],
    exposure: 1,
  },
};

/** The moment as the chosen ideas see it. */
export function look(m: OfficeMoment, dusk: boolean): OfficeMoment {
  return livelier(idea(4) && dusk ? NIGHT : m);
}

/** Idea 1: the screen's light, as cool as its picture and stronger. */
export function screenGlow(light: readonly [string, number]): readonly [string, number] {
  return idea(1) ? ['#b4c4ff', light[1] * 4] : light;
}

/** As the halos in live.ts: screened over what is drawn, adding nothing where the canvas is transparent. */
function screened(texture: CanvasTexture, layer: number, depthTest: boolean): Group {
  const geometry = new PlaneGeometry(1, 1);
  const group = new Group();
  for (const [order, equation, factor] of [
    [10, ReverseSubtractEquation, DstColorFactor],
    [11, AddEquation, DstAlphaFactor],
  ] as const) {
    const material = new MeshBasicMaterial({
      map: texture,
      transparent: true,
      premultipliedAlpha: false,
      depthTest,
      depthWrite: false,
      toneMapped: false,
      fog: false,
      blending: CustomBlending,
      blendEquation: equation,
      blendSrc: factor,
      blendDst: OneFactor,
      blendEquationAlpha: AddEquation,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
    });
    const mesh = new Mesh(geometry, material);
    mesh.layers.set(layer);
    mesh.renderOrder = order;
    group.add(mesh);
  }
  return group;
}

/** Idea 2: the window's glass, a faint cool veil, two soft sheens and the lamp mirrored where the seat sees it. */
function glass(desk: Desk): Mesh {
  const { win, wallZ } = ROOM;
  const W = win.x1 - win.x0;
  const H = win.y1 - win.y0;
  const z = wallZ - 0.04;
  desk.group.updateMatrixWorld(true);
  const bulb = desk.lampLight.getWorldPosition(new Vector3());
  const mirrored = new Vector3(bulb.x, bulb.y, 2 * z - bulb.z);
  const seat = makeCamera('desktop').position;
  const t = (z - seat.z) / (mirrored.z - seat.z);
  const hit = seat.clone().lerp(mirrored, t);
  const u = (hit.x - win.x0) / W;
  const v = 1 - (hit.y - win.y0) / H;
  const texture = canvasTexture(
    300,
    Math.round((300 * H) / W),
    (ctx, w, h) => {
      ctx.fillStyle = 'rgba(205, 214, 255, 0.04)';
      ctx.fillRect(0, 0, w, h);
      const sheen = (x0: number, width: number, alpha: number): void => {
        ctx.save();
        ctx.translate(x0 * w, 0);
        ctx.transform(1, 0, -0.55, 1, 0, 0);
        const g = ctx.createLinearGradient(0, 0, width * w, 0);
        g.addColorStop(0, 'rgba(220, 228, 255, 0)');
        g.addColorStop(0.5, `rgba(220, 228, 255, ${String(alpha)})`);
        g.addColorStop(1, 'rgba(220, 228, 255, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width * w, h);
        ctx.restore();
      };
      sheen(0.32, 0.16, 0.12);
      sheen(0.52, 0.05, 0.09);
      const r = h * 0.5;
      const lamp = ctx.createRadialGradient(u * w, v * h, 0, u * w, v * h, r);
      lamp.addColorStop(0, 'rgba(255, 236, 195, 1)');
      lamp.addColorStop(0.06, 'rgba(255, 205, 140, 0.45)');
      lamp.addColorStop(0.3, 'rgba(255, 180, 110, 0.12)');
      lamp.addColorStop(1, 'rgba(255, 180, 110, 0)');
      ctx.fillStyle = lamp;
      ctx.fillRect(0, 0, w, h);
    },
    false,
  );
  const mesh = new Mesh(
    new PlaneGeometry(W, H),
    new MeshBasicMaterial({
      map: texture,
      transparent: true,
      premultipliedAlpha: false,
      depthWrite: false,
      toneMapped: false,
      fog: false,
      blending: NormalBlending,
    }),
  );
  mesh.position.set((win.x0 + win.x1) / 2, (win.y0 + win.y1) / 2, z);
  mesh.layers.set(LAYERS.room);
  mesh.renderOrder = 5;
  return mesh;
}

/** Idea 1: the screen's cool glow on the desk in front of it, painted once on a quad lying on the desk. */
function screenPool(desk: Desk): Group {
  const texture = canvasTexture(
    256,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.scale(1, h / w);
      const g = ctx.createRadialGradient(w / 2, w * 0.18, 0, w / 2, w * 0.18, w / 2);
      g.addColorStop(0, 'rgba(150, 178, 255, 0.6)');
      g.addColorStop(0.45, 'rgba(140, 165, 255, 0.25)');
      g.addColorStop(1, 'rgba(140, 165, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, w);
      ctx.restore();
    },
    false,
  );
  const group = screened(texture, LAYERS.desk, true);
  desk.group.updateMatrixWorld(true);
  const at = desk.monitor.getWorldPosition(new Vector3());
  group.rotation.x = -Math.PI / 2;
  group.position.set(at.x, ROOM.deskY + 0.0015, at.z + 0.22);
  group.scale.set(1.3, 0.65, 1);
  return group;
}

/** What the chosen ideas add to the scene. */
export function ideasFor(desk: Desk): Group {
  const g = new Group();
  if (idea(1)) g.add(screenPool(desk));
  if (idea(2)) g.add(glass(desk));
  return g;
}
