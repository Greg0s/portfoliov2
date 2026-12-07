/**
 * The office scene, assembled (office spec §3 and §4): the town, the room and the desk, each drawn in its own pass as
 * the layers were, over a cleared depth buffer: the town under the exterior lights with the sky as its environment,
 * then the room, then the desk, each under its own copy of the interior lights with the room as theirs. A pass only
 * sees its own layer, so its shadows come from its own objects only, as in the layers; since nothing that casts a
 * shadow ever moves, the shadow maps are drawn once. The sky behind is HTML: the canvas stays transparent where
 * nothing is drawn.
 */
import {
  CustomBlending,
  Fog,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderChunk,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type Camera,
  type Object3D,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { LightPMREMGenerator } from '../pmrem';
import { coldSource } from '../cold';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { buildCity, type City } from './city';
import { bakeContactShadows, contactPlane } from './contact';
import { isMesh, LAYERS, noPause, type Pause } from './common';
import { screenGlow } from './halo';
import { buildLights, type OfficeLights } from './lighting';
import { MOMENTS, type OfficeMoment } from './moments';
import { buildDesk, type Desk } from './objects';
import { buildRoom } from './room';
import { roomEnvironmentScene, skyTexture } from './sky';
import type { TownGeometry } from './town';
import type { Moment } from '../time';

export type Layer = keyof typeof LAYERS;

export interface OfficeCameras {
  /** The town's camera, and the one of the room and the desk (they part during the arrival only). */
  city: Camera;
  room: Camera;
}

export interface Office {
  scene: Scene;
  room: Object3D;
  desk: Desk;
  city: City;
  lights: { exterior: OfficeLights['exterior']; room: OfficeLights; desk: OfficeLights };
  moment: OfficeMoment;
  /** Draws the three passes; the room and the desk can be faded (during the arrival). */
  render(renderer: WebGLRenderer, cameras: OfficeCameras, opacity?: { room: number; desk: number }): void;
  /**
   * Compiles the programs every pass draws with, one object at a time; `settle` runs after each one that made a new
   * program, and can wait for the driver to link it.
   */
  compile(renderer: WebGLRenderer, camera: Camera, settle: () => Promise<void>): Promise<void>;
  /** Draws one layer alone, on a cleared canvas, as the fallback layers are. */
  renderLayer(renderer: WebGLRenderer, camera: Camera, layer: Layer): void;
  /**
   * Draws one layer out of sight, as `render` would: its buffers, textures and shadow maps go to the GPU, and its
   * programs are put to use, so that the first draw on screen has nothing left to do.
   */
  warm(renderer: WebGLRenderer, camera: Camera, layer: Layer): void;
  dispose(): void;
}

// When cold, the code every material shares is unlike any program the browser linked before (`src/scene/cold.ts`).
ShaderChunk.common = coldSource(ShaderChunk.common);

let isRectAreaReady = false;

/**
 * A pass drawn off screen, then laid over the canvas with an opacity: the room and the desk fading in, as the mockup's
 * layers did in CSS. The pass is drawn into the target exactly as onto the canvas, tone mapped and in sRGB, so that it
 * uses the canvas's own programs: drawn into an ordinary target, every material of the room and the desk would take a
 * second program (no tone mapping, a linear output), a third of the office's, each linked on its own on a phone.
 */
/** The fader's own scene and camera, and how it lays the office over the frame at an opacity. */
interface Fader {
  scene: Scene;
  camera: OrthographicCamera;
  draw(renderer: WebGLRenderer, opacity: number, pass: () => void): void;
  dispose(): void;
}

function fader(): Fader {
  let target: WebGLRenderTarget | null = null;
  // The texture as it is, already premultiplied by its alpha, weighed by the opacity.
  const uniforms = { map: { value: null as Texture | null }, opacity: { value: 1 } };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader:
      'uniform sampler2D map; uniform float opacity; varying vec2 vUv; void main() { gl_FragColor = texture2D(map, vUv) * opacity; }',
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new Scene();
  scene.add(quad);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const size = new Vector2();
  const targetFor = (renderer: WebGLRenderer): WebGLRenderTarget => {
    renderer.getDrawingBufferSize(size);
    if (target?.width !== size.x || target.height !== size.y) {
      target?.dispose();
      target = new WebGLRenderTarget(size.x, size.y, { samples: 4, colorSpace: SRGBColorSpace });
      // Stored as the canvas stores it (8 bits, sRGB values, no decoding when read).
      target.texture.internalFormat = 'RGBA8';
      // three.js tone maps and encodes only what is drawn onto the canvas, or into a WebXR target: this one is
      // treated as such, so that its programs are the canvas's.
      (target as WebGLRenderTarget & { isXRRenderTarget: boolean }).isXRRenderTarget = true;
    }
    return target;
  };
  return {
    /** The scene that lays the pass over the canvas, and its camera. */
    scene,
    camera,
    draw(renderer: WebGLRenderer, opacity: number, pass: () => void): void {
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(targetFor(renderer));
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      pass();
      renderer.setRenderTarget(previous);
      uniforms.map.value = targetFor(renderer).texture;
      uniforms.opacity.value = opacity;
      renderer.render(scene, camera);
    },
    dispose(): void {
      target?.dispose();
      material.dispose();
      quad.geometry.dispose();
    },
  };
}

/** Builds the office; `pause` lets frames through between its parts, so that preparing it never holds the page. */
export async function createOffice(
  renderer: WebGLRenderer,
  momentName: Moment,
  town: TownGeometry,
  rose: Object3D | null,
  pause: Pause = noPause,
  contactMap: Texture | null = null,
): Promise<Office> {
  if (!isRectAreaReady) {
    RectAreaLightUniformsLib.init();
    isRectAreaReady = true;
  }
  const moment = MOMENTS[momentName];
  const scene = new Scene();
  await pause('scene');
  const room = buildRoom();
  await pause('room');
  const desk = await buildDesk(rose, pause);
  const city = buildCity(town, moment);
  await pause('city');
  scene.add(room, desk.group, city.group);
  const roomLights = buildLights(moment, desk);
  const deskLights = buildLights(moment, desk);
  scene.add(roomLights.exterior, roomLights.interior, deskLights.interior);
  scene.fog = new Fog(moment.city.fog, 150, 2700);
  // The desk's contact shadows: the picture made ahead, or made here when there is none (when it is made).
  desk.group.add(contactPlane(contactMap ?? bakeContactShadows(renderer, desk.group).texture));
  scene.add(screenGlow(desk));

  const pmrem = new LightPMREMGenerator(renderer);
  const sky = skyTexture(moment);
  const skyEnv = pmrem.fromEquirectangular(sky).texture;
  await pause('sky environment');
  const roomScene = roomEnvironmentScene(moment);
  const roomEnv: Texture = pmrem.fromScene(roomScene, 0.04, 0.05, 20, {
    position: new Vector3(0, 1.2, -0.4),
    size: 128,
  }).texture;
  pmrem.dispose();
  sky.dispose();
  await pause('room environment');
  roomScene.traverse((node) => {
    if (isMesh(node)) node.geometry.dispose();
  });

  const shadowsDrawn = new Set<Layer>();
  const prepare = (camera: Camera, layer: Layer): void => {
    camera.layers.set(LAYERS[layer]);
    roomLights.exterior.visible = layer === 'city';
    roomLights.interior.visible = layer === 'room';
    deskLights.interior.visible = layer === 'desk';
    scene.environment = layer === 'city' ? skyEnv : roomEnv;
    scene.environmentIntensity = layer === 'city' ? 1 : 0.7;
  };
  const pass = (target: WebGLRenderer, camera: Camera, layer: Layer): void => {
    prepare(camera, layer);
    if (layer !== 'city' && !shadowsDrawn.has(layer)) {
      target.shadowMap.needsUpdate = true;
      shadowsDrawn.add(layer);
    }
    target.render(scene, camera);
  };
  const fade = fader();

  return {
    scene,
    room,
    desk,
    city,
    lights: { exterior: roomLights.exterior, room: roomLights, desk: deskLights },
    moment,
    render(target, cameras, opacity = { room: 1, desk: 1 }) {
      const wasAutoClear = target.autoClear;
      target.toneMappingExposure = moment.room.exposure;
      target.shadowMap.autoUpdate = false;
      target.autoClear = false;
      target.setClearColor(0x000000, 0);
      target.clear();
      pass(target, cameras.city, 'city');
      for (const layer of ['room', 'desk'] as const) {
        const k = opacity[layer];
        if (k <= 0.002) continue;
        target.clearDepth();
        if (k >= 0.998) pass(target, cameras.room, layer);
        else {
          fade.draw(target, k, () => {
            pass(target, cameras.room, layer);
          });
        }
      }
      target.autoClear = wasAutoClear;
    },
    async compile(target, camera, settle) {
      // One object at a time, and only those its layer draws: `compile` alone would take every material of the
      // scene under each layer's lights, programs never used. `settle` runs after each new program.
      const each = async (
        layer: Layer | null,
        root: Object3D,
        seenBy: Camera,
        compileOne: (object: Object3D) => void,
      ): Promise<void> => {
        const objects: Object3D[] = [];
        root.traverse((node) => {
          if ('material' in node && node.material && node.layers.test(seenBy.layers)) objects.push(node);
        });
        for (const object of objects) {
          const before = target.info.programs?.length ?? 0;
          compileOne(object);
          if ((target.info.programs?.length ?? 0) === before) continue;
          await settle();
          if (layer) prepare(camera, layer);
        }
      };
      for (const layer of ['city', 'room', 'desk'] as const) {
        prepare(camera, layer);
        await each(layer, scene, camera, (object) => target.compile(object, camera, scene));
      }
      // What lays the room and the desk over the canvas as they fade in (they are drawn with the canvas's programs).
      await each(null, fade.scene, fade.camera, (object) => target.compile(object, fade.camera, fade.scene));
    },
    renderLayer(target, camera, layer) {
      target.toneMappingExposure = moment.room.exposure;
      target.shadowMap.autoUpdate = true;
      pass(target, camera, layer);
    },
    warm(target, camera, layer) {
      target.toneMappingExposure = moment.room.exposure;
      target.shadowMap.autoUpdate = false;
      pass(target, camera, layer);
    },
    dispose() {
      const textures = new Set<Texture>();
      scene.traverse((node) => {
        if (!isMesh(node)) return;
        node.geometry.dispose();
        (Array.isArray(node.material) ? node.material : [node.material]).forEach((material) => {
          Object.values(material).forEach((value: unknown) => {
            if (value && typeof value === 'object' && 'isTexture' in value) textures.add(value as Texture);
          });
          material.dispose();
        });
      });
      textures.forEach((texture) => {
        texture.dispose();
      });
      [roomLights, deskLights].forEach((set) => {
        set.interior.traverse((node) => {
          const shadow = (node as { shadow?: { map?: { dispose(): void } | null } }).shadow;
          shadow?.map?.dispose();
        });
      });
      city.facades.dispose();
      skyEnv.dispose();
      roomEnv.dispose();
      fade.dispose();
    },
  };
}
