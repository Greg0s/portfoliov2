/**
 * The live planet (main spec §6): Grégoire's model, its generated relief and hair, the museum spot, the wind in the scarf, the rose and the fox's ears and tail. It draws in its own small canvas inside the opening's planet, seen from
 * above with the prototype's camera, so that it lands exactly on its fallback image and takes the opening's float,
 * recession and blur from the CSS like the image did. The journey draws it while it is sharp enough to be seen
 * (`handoff.ts`).
 */
import {
  ACESFilmicToneMapping,
  BufferAttribute,
  BufferGeometry,
  Group,
  Matrix3,
  MathUtils,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  ShaderChunk,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
  type MeshStandardMaterial,
  type Object3D,
} from 'three';
import { addLights, CENTER } from './lights';
import { isMesh, loadPlanetModel, meshIn, type PlanetModel } from './load';
import { foxWind } from './fox';
import { createWind, foxAngles, roseAngle, SCARF_LOOP, type WindState } from './wind';
import { scenePixelRatio } from '../resolution';
import { drawsInSoftware } from '../quality';
import { coldSource } from '../cold';
import type { Arrays } from '../workers/relief';
import type { ReplyTo } from '../workers/client';
import { cancelRelief, reliefFor, startRelief } from './prepare';
import { atRest, watchMoves } from '../rest';

export interface PlanetOptions {
  modelUrl: string;
  /** Draw even with a software renderer (`?planete=live`). */
  forced: boolean;
  mobile: boolean;
  /** The canvas's size in CSS px: the opening's planet square. */
  size: number;
}

export interface LivePlanet {
  canvas: HTMLCanvasElement;
  /**
   * Draws a frame: `delta` ms of wind since the last one (0 holds the pose). Says whether the rest of the scene should
   * be drawn with it: the loops' frames, 30 a second, not the live scene's, drawn at every frame of the screen.
   */
  render(delta: number): boolean;
  /**
   * Draws each part at its own time on the wind's clock, in ms, the wind fully risen: for the planet's loops, rendered
   * at build one part at a time (`scripts/render-planet-loops.ts`).
   */
  renderPose?(times: PartTimes): void;
  resize(size: number, mobile: boolean): void;
  /**
   * Whether its programs linked slowly, one after the other (no parallel compiling, two links of 200 ms and more):
   * a modest GPU, on which the live office, with five times as many programs, would hold the projects for seconds.
   */
  linksSlowly: boolean;
  /** Whether its WebGL context was lost: what was on the GPU is gone, and the planet has to be put together again. */
  isLost(): boolean;
  /** Calls `callback` (one at a time, `null` for none) if its WebGL context is lost. */
  whenLost(callback: (() => void) | null): void;
  dispose(): void;
}

/** Each moving part's time on the wind's clock, in ms. */
export interface PartTimes {
  scarf: number;
  rose: number;
  tail: number;
  ears: number;
}

// When cold, the code every material shares is unlike any program the browser linked before (`src/scene/cold.ts`).
ShaderChunk.common = coldSource(ShaderChunk.common);

/** A program link this long, in ms, says a modest GPU (as for the office, `src/scene/office/live.ts`). */
const SLOW_LINK = 200;

/** Thrown when the device draws WebGL in software. */
export class SlowRenderer extends Error {}

/** How long the wind takes to rise when the planet first moves, so that it leaves its fallback's pose smoothly. */
const WIND_RISE = 1500;

function geometryOf(arrays: Arrays): BufferGeometry {
  const geometry = new BufferGeometry();
  // Copies: the cached arrays stay whole for a planet built again.
  geometry.setAttribute('position', new BufferAttribute(arrays.position.slice(), 3));
  geometry.setAttribute('normal', new BufferAttribute(arrays.normal.slice(), 3));
  geometry.setIndex(new BufferAttribute(arrays.index.slice(), 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * The scarf in the wind (the prototype's `blowScarf`): a wave runs along the ribbon, from nothing at the neck to its
 * free end, rocking it across its face and up and down. Its normals are rebuilt from the moved faces, vertices split
 * on UV seams sharing one. Returns a function that poses the ribbon at a phase, `amount` scaling the wave.
 */
function scarfWind(model: PlanetModel): (phase: number, amount: number) => void {
  const mesh = model.scarf;
  const neck = model.byName('Cube.001');
  const head = model.byName('planet.001');
  if (!mesh || !neck || !head) return () => undefined;
  const geometry = mesh.geometry;
  const rest = geometry.getAttribute('position');
  const restNormal = geometry.getAttribute('normal');
  const count = rest.count;
  const toWorld = mesh.matrixWorld.clone();
  const toLocal = toWorld.clone().invert();
  const toLocalNormal = new Matrix3().setFromMatrix4(toWorld).transpose();
  const normalMatrix = new Matrix3().getNormalMatrix(toWorld);
  const up = new Vector3().setFromMatrixColumn(neck.matrixWorld, 1).normalize();
  const axis = head.getWorldPosition(new Vector3());

  const p = new Float32Array(count * 3);
  const n = new Float32Array(count * 3);
  const radius = new Float32Array(count);
  const v = new Vector3();
  const d = new Vector3();
  for (let i = 0; i < count; i += 1) {
    v.fromBufferAttribute(rest, i).applyMatrix4(toWorld);
    v.toArray(p, i * 3);
    d.fromBufferAttribute(restNormal, i)
      .applyMatrix3(normalMatrix)
      .normalize()
      .toArray(n, i * 3);
    d.copy(v).sub(axis);
    radius[i] = d.addScaledVector(up, -d.dot(up)).length();
  }
  let r0 = Infinity;
  let r1 = -Infinity;
  radius.forEach((r) => {
    r0 = Math.min(r0, r);
    r1 = Math.max(r1, r);
  });
  const len = r1 - r0;
  // Distance along the ribbon (0 at the neck, 1 at the free end) and how much the wave moves each vertex.
  const s = radius.map((r) => (r - r0) / len);
  const k = s.map((x) => Math.pow(MathUtils.smoothstep(x, 0.08, 1), 1.3));
  // Vertices at the same place (UV seams) share one normal.
  const groups = new Uint32Array(count);
  const seen = new Map<string, number>();
  for (let i = 0; i < count; i += 1) {
    const key = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]].map((x) => (x ?? 0).toFixed(5)).join();
    let group = seen.get(key);
    if (group === undefined) {
      group = seen.size;
      seen.set(key, group);
    }
    groups[i] = group;
  }
  const index = geometry.getIndex();
  const triangles = index ? Uint32Array.from(index.array) : Uint32Array.from({ length: count }, (_, i) => i);

  // The quantized model's attributes become plain floats in the same local space.
  const position = new BufferAttribute(new Float32Array(count * 3), 3);
  const normal = new BufferAttribute(new Float32Array(count * 3), 3);
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normal);
  const moved = new Float32Array(count * 3);
  const sums = new Float32Array(seen.size * 3);
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();

  return (phase, amount) => {
    for (let i = 0; i < count; i += 1) {
      const angle = 2 * Math.PI * (1.15 * (s[i] ?? 0) - phase);
      const across = len * 0.07 * (k[i] ?? 0) * Math.sin(angle) * amount;
      const lift = len * 0.045 * (k[i] ?? 0) * Math.sin(angle + 1.2) * amount;
      for (let j = 0; j < 3; j += 1) {
        const o = i * 3 + j;
        moved[o] = (p[o] ?? 0) + (n[o] ?? 0) * across + up.getComponent(j) * lift;
      }
    }
    sums.fill(0);
    for (let t = 0; t < triangles.length; t += 3) {
      const ia = triangles[t] ?? 0;
      const ib = triangles[t + 1] ?? 0;
      const ic = triangles[t + 2] ?? 0;
      a.fromArray(moved, ia * 3);
      b.fromArray(moved, ib * 3).sub(a);
      c.fromArray(moved, ic * 3).sub(a);
      b.cross(c);
      for (const i of [ia, ib, ic]) {
        const g = (groups[i] ?? 0) * 3;
        sums[g] = (sums[g] ?? 0) + b.x;
        sums[g + 1] = (sums[g + 1] ?? 0) + b.y;
        sums[g + 2] = (sums[g + 2] ?? 0) + b.z;
      }
    }
    for (let i = 0; i < count; i += 1) {
      v.fromArray(moved, i * 3).applyMatrix4(toLocal);
      position.setXYZ(i, v.x, v.y, v.z);
      d.fromArray(sums, (groups[i] ?? 0) * 3).normalize();
      // On the same side as the file's normal.
      if (d.x * (n[i * 3] ?? 0) + d.y * (n[i * 3 + 1] ?? 0) + d.z * (n[i * 3 + 2] ?? 0) < 0) d.negate();
      d.applyMatrix3(toLocalNormal).normalize();
      normal.setXYZ(i, d.x, d.y, d.z);
    }
    position.needsUpdate = true;
    normal.needsUpdate = true;
    geometry.computeBoundingSphere();
  };
}

/** The rose sways on screen around the foot of its stem: a pivot there, turning around the camera's axis. */
function roseSway(model: PlanetModel): (degrees: number) => void {
  const rose = model.rose;
  const first = meshIn(rose ?? undefined);
  if (!rose || !first || !rose.parent) return () => undefined;
  const center = model.planet.getWorldPosition(new Vector3());
  const position = first.geometry.getAttribute('position');
  const v = new Vector3();
  const foot = new Vector3();
  let best = Infinity;
  for (let i = 0; i < position.count; i += 1) {
    v.fromBufferAttribute(position, i).applyMatrix4(first.matrixWorld);
    const distance = v.distanceTo(center);
    if (distance < best) {
      best = distance;
      foot.copy(v);
    }
  }
  const pivot: Object3D = new Group();
  pivot.position.copy(foot);
  model.root.add(pivot);
  pivot.updateMatrixWorld(true);
  pivot.attach(rose);
  // The camera looks down −y: a clockwise turn on screen is a negative turn around y.
  return (degrees) => {
    pivot.rotation.y = MathUtils.degToRad(-degrees);
  };
}

export async function createPlanet(container: HTMLElement, options: PlanetOptions): Promise<LivePlanet> {
  const isMobile = options.mobile;
  // Without a GPU, the live planet would hold the page: the image stays, before anything is downloaded.
  if (!options.forced && drawsInSoftware()) throw new SlowRenderer();
  const steps = pauses(1500);
  // The relief's surface builds while the model downloads (the journey may have started both already).
  startRelief(isMobile);
  try {
    let model: PlanetModel;
    try {
      model = await loadPlanetModel(options.modelUrl, () => steps.pause(null));
    } catch (error) {
      cancelRelief();
      throw error;
    }
    await steps.pause('model');
    const geometry = await reliefFor(isMobile, model.calm);
    return await assemble(container, options, model, geometry, steps.pause);
  } finally {
    steps.stop();
  }
}

/** What three's programs answer and its types leave out. */
interface Program {
  program: globalThis.WebGLProgram;
}

/**
 * Lets the frames through between the steps of the planet's assembly, and waits for the page at rest, `patience` ms
 * in all at most: the planet is put together during the first gesture, which its steps (the environment above all)
 * would otherwise hold. `step` names the work done since the last pause, kept as a measure (`planet:<step>`) for
 * `?mesure=1`; none after a wait for the network or the worker.
 */
function pauses(patience: number): { pause: (step: string | null) => Promise<void>; stop: () => void } {
  const moves = watchMoves();
  let left = patience;
  let start = performance.now();
  return {
    pause: async (step) => {
      if (step) performance.measure(`planet:${step}`, { start, end: performance.now() });
      await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
      // Its patience spent, the planet still waits for an animation that holds the page.
      const waited = performance.now();
      await atRest(moves, Math.max(0, left));
      left -= performance.now() - waited;
      start = performance.now();
    },
    stop: () => {
      moves.stop();
    },
  };
}

async function assemble(
  container: HTMLElement,
  options: PlanetOptions,
  model: PlanetModel,
  relief: ReplyTo<'planet'>,
  pause: (step: string | null) => Promise<void>,
): Promise<LivePlanet> {
  await pause(null);
  model.planet.geometry.dispose();
  model.planet.geometry = geometryOf(relief.planet);
  const planetMaterial = model.planet.material as MeshStandardMaterial;
  planetMaterial.roughness = 0.93;
  planetMaterial.color.setRGB(0.135, 0.19, 0.27);
  model.hair.geometry.dispose();
  model.hair.geometry = geometryOf(relief.hair);
  // A brighter, glossier gold than the file's, as in the Blender render.
  const hairMaterial = model.hair.material as MeshStandardMaterial;
  hairMaterial.roughness = 0.4;
  hairMaterial.color.set(0xf5cb3a);

  await pause('geometry');
  const canvas = document.createElement('canvas');
  canvas.className = 'planet-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  container.append(canvas);
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // A lost context (the GPU taken back while the tab was away, a driver's reset) takes the environment's reflections
  // with it, which three.js does not make again when the context comes back: the planet would come back dark. It
  // says so instead, for the journey to show its image and put it together again.
  let isLost = false;
  let isDisposed = false;
  let onLost: (() => void) | null = null;
  canvas.addEventListener('webglcontextlost', () => {
    if (isDisposed) return;
    isLost = true;
    onLost?.();
  });

  await pause('canvas');
  const scene = new Scene();
  scene.add(model.root);
  const lights = addLights(scene, renderer, 2048);
  await pause('environment');
  const blow = scarfWind(model);
  const sway = roseSway(model);
  const fox = foxWind(model);
  blow(0, 0);

  const camera = new PerspectiveCamera(20, 1, 0.1, 400);
  camera.up.set(0, 0, -1);
  camera.position.set(CENTER.x, 15.5, CENTER.z);
  camera.lookAt(CENTER);

  const wind = createWind();
  let windState: WindState = { scarfPhase: 0, roseDeg: 0, tailDeg: 0, earsDeg: [0, 0] };
  let moving = 0;

  const sizeOf = new Vector2();
  const resize = (size: number, mobile: boolean): void => {
    const ratio = scenePixelRatio(window.devicePixelRatio || 1, mobile);
    // Sized again only when its size changes (a planet kept from a former visit of the home comes back at its size):
    // sizing a canvas throws its drawing buffer away, even at the same size.
    const current = renderer.getSize(sizeOf);
    if (ratio === renderer.getPixelRatio() && current.x === size && current.y === size) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(size, size, false);
  };
  resize(options.size, options.mobile);
  let slowLinks = 0;
  // Shaders compile in parallel where the browser can, so the first frame does not hold the page. Elsewhere (phones,
  // among them), the first frame would wait for every link at once: each program is linked in a task of its own.
  if (renderer.extensions.has('KHR_parallel_shader_compile')) {
    await renderer.compileAsync(scene, camera);
    await pause(null);
  } else {
    renderer.compile(scene, camera);
    const gl = renderer.getContext();
    let done = 'compile';
    for (const program of (renderer.info.programs ?? []) as unknown as Program[]) {
      await pause(done);
      // Asking whether it is linked makes this task wait for it, and for it alone.
      const start = performance.now();
      gl.getProgramParameter(program.program, gl.LINK_STATUS);
      if (performance.now() - start >= SLOW_LINK) slowLinks += 1;
      done = 'link';
    }
    await pause(done);
  }
  // The first frame puts the buffers, the textures and the shadow's program on the GPU: drawn here, at rest too.
  renderer.render(scene, camera);
  await pause('first frame');

  return {
    canvas,
    render(delta) {
      if (delta > 0) {
        windState = wind.advance(delta);
        moving += delta;
        const amount = MathUtils.smoothstep(moving, 0, WIND_RISE);
        blow(windState.scarfPhase, amount);
        sway(windState.roseDeg * amount);
        fox(windState.tailDeg * amount, [windState.earsDeg[0] * amount, windState.earsDeg[1] * amount]);
      }
      renderer.render(scene, camera);
      return false;
    },
    renderPose(times) {
      blow((times.scarf / SCARF_LOOP) % 1, 1);
      sway(roseAngle(times.rose));
      fox(foxAngles(times.tail).tailDeg, foxAngles(times.ears).earsDeg);
      renderer.render(scene, camera);
    },
    resize,
    linksSlowly: slowLinks >= 2,
    isLost: () => isLost,
    whenLost(callback) {
      onLost = callback;
    },
    dispose() {
      isDisposed = true;
      onLost = null;
      scene.traverse((mesh) => {
        if (!isMesh(mesh)) return;
        mesh.geometry.dispose();
        (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((material) => {
          Object.values(material).forEach((value: unknown) => {
            if (value instanceof Texture) value.dispose();
          });
          material.dispose();
        });
      });
      lights.dispose();
      renderer.dispose();
      if (!isLost) renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
