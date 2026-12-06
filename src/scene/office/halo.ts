/**
 * Light painted over the office: soft glows laid in screen blending over what is drawn, the halos of the setting sun
 * and the lamp (live.ts), and the screen's glow on the desk. They share one program, that of a textured basic material.
 */
import {
  AddEquation,
  CanvasTexture,
  CustomBlending,
  DstAlphaFactor,
  DstColorFactor,
  Group,
  Mesh,
  MeshBasicMaterial,
  OneFactor,
  PlaneGeometry,
  ReverseSubtractEquation,
  SRGBColorSpace,
  Vector3,
  ZeroFactor,
  type Texture,
} from 'three';
import { LAYERS, ROOM } from './common';
import type { Desk } from './objects';

/**
 * A glow drawn over black: its colours are already weighed by their alpha in sRGB, as the browser does when it blends
 * a CSS gradient. Weighing them in the shader would do it in linear light and brighten the faint edge of the glow a
 * lot. `paint` draws it on the canvas, black already.
 */
export function glowCanvas(
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    paint(ctx, w, h);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * A glow laid over what is drawn, blended as the CSS `screen` mode. Where the canvas is transparent, the sky behind is
 * HTML and has its own twin of the halos: there the glow must add nothing, or the page would add it to the sky instead
 * of screening it. So it adds `glow × (alpha − colour)` of what is drawn, in two draws: one takes off `glow × colour`,
 * the next adds `glow × alpha`. `depthTest`: whether what is in front hides it.
 */
export function screened(texture: Texture, layer: number, depthTest = false): Group {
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
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  return group;
}

/**
 * The screen's cool glow on the desk in front of it, painted once on a quad lying on the desk: the objects on the desk
 * hide it. Its light falls too low for the screen's area light to show it.
 */
export function screenGlow(desk: Desk): Group {
  const texture = glowCanvas(256, 128, (ctx, w, h) => {
    ctx.save();
    ctx.scale(1, h / w);
    const gradient = ctx.createRadialGradient(w / 2, w * 0.18, 0, w / 2, w * 0.18, w / 2);
    gradient.addColorStop(0, 'rgba(150, 178, 255, 0.6)');
    gradient.addColorStop(0.45, 'rgba(140, 165, 255, 0.25)');
    gradient.addColorStop(1, 'rgba(140, 165, 255, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, w);
    ctx.restore();
  });
  const glow = screened(texture, LAYERS.desk, true);
  desk.group.updateMatrixWorld(true);
  const at = desk.monitor.getWorldPosition(new Vector3());
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(at.x, ROOM.deskY + 0.0015, at.z + 0.22);
  glow.scale.set(1.3, 0.65, 1);
  return glow;
}
