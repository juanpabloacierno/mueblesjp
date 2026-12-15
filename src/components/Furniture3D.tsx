import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { materialFor } from '../lib/catalog';
import { backLook, decorLook, type DecorLook } from '../lib/decor';
import { mm } from '../lib/format';
import { tr } from '../lib/i18n';
import { buildScene, sceneBounds, type SceneBox, type SceneFinish } from '../lib/scene';
import type { ShelfUnit, ShelfUnitResult } from '../lib/types';
import { Segmented } from './ui';
import './furniture3d.css';

type DoorMode = 'cerradas' | 'abiertas' | 'sin';
type ViewKey = 'frente' | 'tres-cuartos' | 'lado' | 'arriba';

interface Props {
  unit: ShelfUnit;
  result: ShelfUnitResult;
  /** Modo claro u oscuro de la página: al cambiar se repintan el fondo, el piso y la pared. */
  theme?: 'light' | 'dark';
}

/** Direcciones de cámara de cada vista (desde el centro del mueble). */
const VIEWS: Record<ViewKey, [number, number, number]> = {
  frente: [0, 0.1, 1],
  'tres-cuartos': [0.5, 0.12, 1],
  lado: [1, 0.12, 0.22],
  arriba: [0.08, 1, 0.42],
};

/** Generador pseudoaleatorio con semilla: la veta sale igual cada vez. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shade(hex: string, amount: number): string {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amount)));
  return `#${c.getHexString()}`;
}

/** Textura de veta de madera dibujada en un canvas (vertical u horizontal). */
function woodTexture(hex: string, vertical: boolean, seed: number): THREE.Texture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = rng(seed);
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, size, size);
  // Vetas: líneas onduladas más claras y más oscuras.
  for (let i = 0; i < 70; i++) {
    const x0 = rand() * size;
    const amp = 2 + rand() * 9;
    const freq = 0.004 + rand() * 0.012;
    const phase = rand() * Math.PI * 2;
    ctx.strokeStyle = shade(hex, (rand() - 0.6) * 0.16);
    ctx.globalAlpha = 0.25 + rand() * 0.45;
    ctx.lineWidth = 0.6 + rand() * 2.4;
    ctx.beginPath();
    for (let y = 0; y <= size; y += 8) {
      const x = x0 + Math.sin(y * freq + phase) * amp;
      if (y === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (!vertical) {
    tex.center.set(0.5, 0.5);
    tex.rotation = Math.PI / 2;
  }
  return tex;
}

/** Textura de aglomerado: puntitos de viruta. */
function speckleTexture(hex: string): THREE.Texture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = rng(7);
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = shade(hex, (rand() - 0.5) * 0.25);
    ctx.fillRect(rand() * size, rand() * size, 1 + rand() * 3, 1 + rand() * 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Sombra de contacto: mancha suave debajo del mueble para que "apoye" en el piso. */
function contactShadowTexture(): THREE.Texture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

interface Looks {
  exterior: DecorLook;
  interior: DecorLook;
  fondo: DecorLook;
}

function cssColor(name: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

/**
 * Hacia dónde se separa cada pieza en la vista explotada (mm, con la vista al 100 %).
 * Los laterales van a los costados, el techo arriba, estantes, divisores, puertas y cajones
 * hacia adelante; el fondo y lo que apoya en el piso quedan en su lugar.
 */
function explodeOffset(b: SceneBox, center: THREE.Vector3, size: THREE.Vector3): THREE.Vector3 {
  const bx = (b.pivotX ?? b.x + b.w / 2) - center.x;
  const by = b.y + b.h / 2 - center.y;
  const side = Math.sign(bx) || 1;
  const n = b.name;
  let x = 0;
  let y = 0;
  let z = 0;
  if (n === 'Lateral') x = side * size.x * 0.32;
  else if (n === 'Lateral interior') x = side * size.x * 0.12;
  else if (n === 'Techo') y = size.y * 0.22;
  else if (n === 'Estante maletero') {
    y = size.y * 0.1;
    z = size.z * 0.5;
  } else if (n === 'Fondo' || n === 'Pata') {
    // Quedan en su lugar.
  } else if (n === 'Piso') z = size.z * 0.25;
  else if (n === 'Zócalo') z = size.z * 0.75;
  else if (n === 'Zócalo trasero') z = size.z * 0.35;
  else if (/^Divisor/.test(n)) z = size.z * 0.55;
  else if (n === 'Faldón') z = size.z * 0.35;
  else if (b.pullZ) z = size.z * 1.0; // cajón: frente, caja y tirador juntos
  else if (/^Puerta/.test(n) || n === 'Tirador') {
    // Las puertas salen hacia adelante y se abren hacia los costados, para ver el interior.
    z = size.z * 1.15;
    x = bx * 0.5;
  } else {
    // Estantes, barras, zapateros: adelante y un poco separados en altura.
    z = size.z * 0.9;
    y = by * 0.18;
  }
  // Nada por debajo del piso.
  if (b.y + y < 0) y = -b.y;
  return new THREE.Vector3(x, y, z);
}

/** Distancia de cámara para que entre un cubo de lado `size` a lo alto y a lo ancho. */
function fitDistance(camera: THREE.PerspectiveCamera, size: number, margin = 1.35): number {
  const v = THREE.MathUtils.degToRad(camera.fov / 2);
  const h = Math.atan(Math.tan(v) * camera.aspect);
  return (size / 2 / Math.tan(Math.min(v, h))) * margin;
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="v3d-icon">
      {children}
    </svg>
  );
}

const VIEW_ICONS: Record<ViewKey, ReactNode> = {
  frente: (
    <Icon>
      <rect x="5" y="3.5" width="10" height="13" rx="1" />
      <path d="M10 3.5v13M5 10h10" />
    </Icon>
  ),
  'tres-cuartos': (
    <Icon>
      <path d="M4 6.5l6-3 6 3v7l-6 3-6-3z" />
      <path d="M4 6.5l6 3 6-3M10 9.5v7" />
    </Icon>
  ),
  lado: (
    <Icon>
      <rect x="7" y="3.5" width="6" height="13" rx="1" />
      <path d="M7 7h6" />
    </Icon>
  ),
  arriba: (
    <Icon>
      <rect x="3.5" y="6" width="13" height="8" rx="1" />
      <path d="M10 2.5v2M8.5 3.5L10 2l1.5 1.5" />
    </Icon>
  ),
};

export default function Furniture3D({ unit, result, theme }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<Record<'w' | 'h' | 'd', HTMLSpanElement | null>>({ w: null, h: null, d: null });
  const stateRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    group: THREE.Group;
    items: { obj: THREE.Object3D; box: SceneBox; base: THREE.Vector3; ex: THREE.Vector3 }[];
    dims: THREE.Group | null;
    dimPoints: Record<'w' | 'h' | 'd', THREE.Vector3>;
    render: () => void;
    kick: () => void;
    resize: () => void;
  } | null>(null);
  const [doorMode, setDoorMode] = useState<DoorMode>('cerradas');
  const [explode, setExplode] = useState(0);
  const [view, setView] = useState<ViewKey | null>('tres-cuartos');
  const [showDims, setShowDims] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [failed, setFailed] = useState(false);
  /** Estado de las animaciones (se leen en el bucle de dibujo, sin volver a renderizar React). */
  const anim = useRef({ doorGoal: 0, doorP: 0, explodeGoal: 0, explodeP: 0, auto: false, autoDir: 1, dims: false, fs: false });
  const tween = useRef<{ fromPos: THREE.Vector3; fromT: THREE.Vector3; toPos: THREE.Vector3; toT: THREE.Vector3; start: number; dur: number } | null>(null);
  /** Ya se encuadró la cámara: los cambios del mueble no la mueven. */
  const framed = useRef(false);
  const fsApi = typeof document !== 'undefined' && !!document.fullscreenEnabled;

  const boxes = useMemo(() => buildScene(unit, result), [unit, result]);
  const m = unit.material;
  const looks: Looks = useMemo(() => {
    const ext = materialFor(m, 'exterior');
    const int = materialFor(m, 'interior');
    return {
      exterior: decorLook(ext.brand, ext.color, ext.boardType, ext.hasGrain),
      interior: decorLook(int.brand, int.color, int.boardType, int.hasGrain),
      fondo: backLook(m.backType),
    };
  }, [m]);
  const rawType = { exterior: materialFor(m, 'exterior').boardType, interior: materialFor(m, 'interior').boardType };

  // --- Inicializa three.js una sola vez ---
  useEffect(() => {
    const mount = mountRef.current!;
    const viewEl = viewRef.current!;
    // Cámara nueva: hay que encuadrarla (en desarrollo React monta dos veces).
    framed.current = false;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    } catch {
      setFailed(true);
      return;
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    // Luz ambiente de una habitación: da reflejos a los cromados y suaviza las sombras.
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.5;
    pmrem.dispose();
    const camera = new THREE.PerspectiveCamera(32, 1, 10, 60000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.495;

    scene.add(new THREE.HemisphereLight(0xfbfaf7, 0xb8b0a4, 1.05));
    // Luz principal cálida con sombra suave y luz de relleno algo fría.
    const sun = new THREE.DirectionalLight(0xfff4e6, 2.15);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.6;
    sun.shadow.radius = 4;
    scene.add(sun, sun.target);
    const fill = new THREE.DirectionalLight(0xe6eeff, 0.6);
    scene.add(fill);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000), new THREE.MeshStandardMaterial({ color: 0xd9d6d0, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.name = 'floor';
    scene.add(floor);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(40000, 20000), new THREE.MeshStandardMaterial({ color: 0xeceae6, roughness: 1 }));
    wall.position.set(0, 10000, -4);
    wall.receiveShadow = true;
    wall.name = 'wall';
    scene.add(wall);

    const group = new THREE.Group();
    scene.add(group);

    // Etiquetas de medidas: siguen a sus puntos en pantalla.
    const updateLabels = () => {
      const st = stateRef.current;
      if (!st) return;
      const visible = anim.current.dims && !!st.dims;
      const cw = renderer.domElement.clientWidth;
      const ch = renderer.domElement.clientHeight;
      (['w', 'h', 'd'] as const).forEach((k) => {
        const el = labelRefs.current[k];
        if (!el) return;
        if (!visible) {
          el.style.visibility = 'hidden';
          return;
        }
        const v = st.dimPoints[k].clone();
        group.localToWorld(v);
        v.project(camera);
        const hidden = v.z > 1 || Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2;
        el.style.visibility = hidden ? 'hidden' : 'visible';
        el.style.transform = `translate(${((v.x + 1) / 2) * cw}px, ${((1 - v.y) / 2) * ch}px) translate(-50%, -50%)`;
      });
    };

    const draw = () => {
      controls.update();
      renderer.render(scene, camera);
      updateLabels();
    };
    let frame = 0;
    const render = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    controls.addEventListener('change', render);
    // Al tocar el mueble se cortan las animaciones de cámara.
    controls.addEventListener('start', () => {
      tween.current = null;
      if (anim.current.auto) setAutoRotate(false);
      setView(null);
    });

    // Pose de cada pieza: posición de base + puertas abiertas + vista explotada.
    const pose = () => {
      const st = stateRef.current;
      if (!st) return;
      const { doorP: p, explodeP: e } = anim.current;
      // Al separar las piezas la cámara se aleja un poco, para que todo siga entrando.
      const zoom = 1 / (1 + 0.6 * e);
      if (Math.abs(camera.zoom - zoom) > 1e-4) {
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
      }
      for (const { obj, box, base, ex } of st.items) {
        obj.position.copy(base).addScaledVector(ex, e);
        if (box.hinge) obj.rotation.y = (box.hinge === 'izquierda' ? -1 : 1) * p * THREE.MathUtils.degToRad(100);
        if (box.slideX) obj.position.x += p * box.slideX;
        if (box.pullZ) obj.position.z += p * box.pullZ;
      }
    };

    // Un solo bucle para todas las animaciones; se detiene solo cuando no queda nada en movimiento.
    let looping = false;
    let loopRaf = 0;
    let last = 0;
    const Y = new THREE.Vector3(0, 1, 0);
    const loop = (now: number) => {
      const a = anim.current;
      const dt = Math.min(64, now - last || 16);
      last = now;
      let active = false;
      const k = reduce ? 1 : 1 - Math.exp(-dt / 85);
      for (const [goal, cur] of [
        ['doorGoal', 'doorP'],
        ['explodeGoal', 'explodeP'],
      ] as const) {
        const d = a[goal] - a[cur];
        if (Math.abs(d) > 0.0015) {
          a[cur] += d * k;
          active = true;
        } else a[cur] = a[goal];
      }
      const tw = tween.current;
      if (tw) {
        const t = tw.dur ? Math.min(1, (now - tw.start) / tw.dur) : 1;
        const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        camera.position.lerpVectors(tw.fromPos, tw.toPos, eased);
        controls.target.lerpVectors(tw.fromT, tw.toT, eased);
        if (t < 1) active = true;
        else tween.current = null;
      }
      if (a.auto) {
        // Va y vuelve de un lado al otro por delante, sin pasar por detrás de la pared.
        const off = camera.position.clone().sub(controls.target);
        const theta = Math.atan2(off.x, off.z);
        if (theta > 1.05 && a.autoDir > 0) a.autoDir = -1;
        if (theta < -1.05 && a.autoDir < 0) a.autoDir = 1;
        off.applyAxisAngle(Y, a.autoDir * dt * 0.00042);
        camera.position.copy(controls.target).add(off);
        active = true;
      }
      pose();
      draw();
      if (active) loopRaf = requestAnimationFrame(loop);
      else looping = false;
    };
    const kick = () => {
      if (looping) return;
      looping = true;
      last = performance.now();
      loopRaf = requestAnimationFrame(loop);
    };

    const resize = () => {
      let w = viewEl.clientWidth;
      let h: number;
      if (anim.current.fs) {
        h = viewEl.clientHeight;
      } else {
        h = Math.max(340, Math.min(window.innerHeight * 0.7, w < 600 ? w * 1.15 : w * 0.9));
      }
      w = Math.max(1, w);
      h = Math.max(1, h);
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      render();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(viewEl);
    stateRef.current = {
      renderer,
      scene,
      camera,
      controls,
      group,
      items: [],
      dims: null,
      dimPoints: { w: new THREE.Vector3(), h: new THREE.Vector3(), d: new THREE.Vector3() },
      render,
      kick,
      resize,
    };
    resize();

    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(loopRaf);
      controls.dispose();
      renderer.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
          o.geometry.dispose();
          const mat = o.material as THREE.Material | THREE.Material[];
          (Array.isArray(mat) ? mat : [mat]).forEach((mm) => mm.dispose());
        }
      });
      mount.removeChild(renderer.domElement);
      stateRef.current = null;
    };
  }, []);

  /** Lleva la cámara a una vista, con una transición suave. */
  const goTo = (key: ViewKey, instant = false) => {
    const st = stateRef.current;
    if (!st) return;
    const bounds = sceneBounds(boxes);
    const size = Math.max(bounds.max.x - bounds.min.x, bounds.max.y - bounds.min.y, bounds.max.z - bounds.min.z);
    const target = new THREE.Vector3(0, (bounds.min.y + bounds.max.y) / 2, 0);
    const extra = key === 'arriba' ? 1.15 : 1;
    const dist = fitDistance(st.camera, size) * extra;
    const toPos = target.clone().add(new THREE.Vector3(...VIEWS[key]).normalize().multiplyScalar(dist));
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (instant) {
      st.camera.position.copy(toPos);
      st.controls.target.copy(target);
      tween.current = null;
      st.render();
    } else {
      tween.current = { fromPos: st.camera.position.clone(), fromT: st.controls.target.clone(), toPos, toT: target, start: performance.now(), dur: reduce ? 0 : 700 };
      st.kick();
    }
    setView(key);
  };

  // --- Arma el mueble cada vez que cambia ---
  useEffect(() => {
    const st = stateRef.current;
    if (!st) return;
    const { group, scene, camera, controls } = st;
    // Limpia lo anterior.
    group.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
        o.geometry.dispose();
        const mat = o.material as THREE.Material | THREE.Material[];
        (Array.isArray(mat) ? mat : [mat]).forEach((mm) => {
          const map = (mm as THREE.MeshStandardMaterial).map;
          if (map) map.dispose();
          mm.dispose();
        });
      }
    });
    group.clear();
    st.items = [];
    st.dims = null;

    const dark = getComputedStyle(document.documentElement).colorScheme.includes('dark');
    scene.background = new THREE.Color(cssColor('--surface', dark ? '#161e1b' : '#fbfcfb'));
    (scene.getObjectByName('floor') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material.color.set(dark ? 0x2a2f2c : 0xd9d6d0);
    (scene.getObjectByName('wall') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material.color.set(dark ? 0x323835 : 0xeceae6);

    // Materiales por terminación y sentido de veta.
    const cache = new Map<string, THREE.Material>();
    const materialOf = (finish: SceneFinish, vertical: boolean): THREE.Material => {
      const key = `${finish}-${vertical ? 'v' : 'h'}`;
      const hit = cache.get(key);
      if (hit) return hit;
      let mat: THREE.Material;
      if (finish === 'metal') {
        mat = new THREE.MeshStandardMaterial({ color: 0xd4d8dc, metalness: 0.9, roughness: 0.22 });
      } else {
        const look = finish === 'fondo' ? looks.fondo : looks[finish];
        const type = finish === 'fondo' ? null : rawType[finish];
        const map = type === 'aglomerado' ? speckleTexture(look.hex) : look.wood ? woodTexture(look.hex, vertical, finish === 'exterior' ? 11 : 23) : null;
        mat = new THREE.MeshStandardMaterial({ color: map ? 0xffffff : look.hex, map, roughness: 0.6, metalness: 0 });
      }
      cache.set(key, mat);
      return mat;
    };
    const edgeMat = new THREE.LineBasicMaterial({ color: dark ? 0x0b0f0d : 0x3a3530, transparent: true, opacity: dark ? 0.55 : 0.28 });

    const bounds = sceneBounds(boxes);
    const center = new THREE.Vector3((bounds.min.x + bounds.max.x) / 2, (bounds.min.y + bounds.max.y) / 2, (bounds.min.z + bounds.max.z) / 2);
    const sizeV = new THREE.Vector3(bounds.max.x - bounds.min.x, bounds.max.y - bounds.min.y, bounds.max.z - bounds.min.z);
    const size = Math.max(sizeV.x, sizeV.y, sizeV.z);

    for (const b of boxes) {
      const vertical = b.h >= Math.max(b.w, b.d);
      let geom: THREE.BufferGeometry;
      if (b.shape === 'cylinder') {
        geom = new THREE.CylinderGeometry(b.h / 2, b.h / 2, b.w, 20);
        geom.rotateZ(Math.PI / 2);
      } else if (b.shape === 'post') {
        geom = new THREE.CylinderGeometry(b.w / 2, b.w / 2, b.h, 20);
      } else {
        geom = new THREE.BoxGeometry(b.w, b.h, b.d);
      }
      const mesh = new THREE.Mesh(geom, materialOf(b.finish, vertical));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (!b.shape || b.shape === 'box') mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geom, 25), edgeMat));
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      const cz = b.z + b.d / 2;
      if (b.tilt) mesh.rotation.x = b.tilt;
      let obj: THREE.Object3D = mesh;
      if (b.hinge && b.pivotX !== undefined && b.pivotZ !== undefined) {
        // La puerta cuelga de un pivote en su eje de bisagras.
        const pivot = new THREE.Object3D();
        pivot.position.set(b.pivotX, 0, b.pivotZ);
        mesh.position.set(cx - b.pivotX, cy, cz - b.pivotZ);
        pivot.add(mesh);
        obj = pivot;
      } else {
        mesh.position.set(cx, cy, cz);
      }
      obj.userData.door = /^Puerta|^Tirador/.test(b.name) && !b.pullZ;
      group.add(obj);
      st.items.push({ obj, box: b, base: obj.position.clone(), ex: explodeOffset(b, center, sizeV) });
    }

    // Sombra de contacto debajo del mueble.
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(sizeV.x * 1.3 + 200, sizeV.z * 1.9 + 200),
      new THREE.MeshBasicMaterial({ map: contactShadowTexture(), transparent: true, depthWrite: false, opacity: dark ? 0.75 : 0.5 }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(center.x, 0.8, center.z);
    shadow.renderOrder = 1;
    group.add(shadow);

    // Cotas generales: ancho, alto y profundidad.
    {
      const W = result.size.width;
      const H = result.size.height;
      const D = result.size.depth + result.doors.extraDepth;
      const off = Math.max(70, size * 0.05);
      const tick = off * 0.35;
      const pts: number[] = [];
      const seg = (a: [number, number, number], b: [number, number, number]) => pts.push(...a, ...b);
      // Ancho: en el piso, por delante.
      seg([0, 1, D + off], [W, 1, D + off]);
      seg([0, 1, D], [0, 1, D + off + tick]);
      seg([W, 1, D], [W, 1, D + off + tick]);
      // Alto: a la izquierda, sobre el frente.
      seg([-off, 0, D], [-off, H, D]);
      seg([0, 0, D], [-off - tick, 0, D]);
      seg([0, H, D], [-off - tick, H, D]);
      // Profundidad: en el piso, a la derecha.
      seg([W + off, 1, 0], [W + off, 1, D]);
      seg([W, 1, 0], [W + off + tick, 1, 0]);
      seg([W, 1, D], [W + off + tick, 1, D]);
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const lines = new THREE.LineSegments(geom, new THREE.LineBasicMaterial({ color: new THREE.Color(cssColor('--dim', '#1e6b57')), depthTest: false, transparent: true }));
      lines.renderOrder = 10;
      const dims = new THREE.Group();
      dims.add(lines);
      dims.visible = anim.current.dims;
      group.add(dims);
      st.dims = dims;
      st.dimPoints = { w: new THREE.Vector3(W / 2, 1, D + off), h: new THREE.Vector3(-off, H / 2, D), d: new THREE.Vector3(W + off, 1, D / 2) };
    }

    // Encuadre: vista de tres cuartos.
    // El mueble se dibuja centrado en x para que gire sobre sí mismo.
    group.position.set(-center.x, 0, -center.z);
    // La pared queda justo detrás del mueble (z = 0 de la escena es la cara de atrás).
    (scene.getObjectByName('wall') as THREE.Mesh).position.z = -center.z - 4;
    const target = new THREE.Vector3(0, center.y, 0);
    const dist = fitDistance(camera, size);
    if (!framed.current) {
      camera.position.copy(target).add(new THREE.Vector3(...VIEWS['tres-cuartos']).normalize().multiplyScalar(dist));
      controls.target.copy(target);
      framed.current = true;
    }
    controls.minDistance = size * 0.4;
    controls.maxDistance = size * 5;
    const sun = scene.children.find((o) => o instanceof THREE.DirectionalLight && o.castShadow) as THREE.DirectionalLight;
    sun.position.set(-size * 0.8, size * 1.6, size * 1.4);
    sun.target.position.set(0, center.y * 0.5, 0);
    const sc = sun.shadow.camera;
    sc.left = -size;
    sc.right = size;
    sc.top = size;
    sc.bottom = -size;
    sc.near = 10;
    sc.far = size * 5;
    sc.updateProjectionMatrix();
    const fill = scene.children.find((o) => o instanceof THREE.DirectionalLight && !o.castShadow) as THREE.DirectionalLight;
    fill.position.set(size * 1.2, size * 0.6, size);
    // Puertas visibles u ocultas según el modo, y pose actual (abiertas, explotada).
    group.children.forEach((o) => {
      if (o.userData.door) o.visible = doorMode !== 'sin';
    });
    st.kick();
    // `theme` solo para repintar: los colores se leen de la página.
  }, [boxes, looks, theme, result]);

  // --- Puertas: cerradas, abiertas o sin puertas ---
  useEffect(() => {
    const st = stateRef.current;
    if (!st) return;
    anim.current.doorGoal = doorMode === 'abiertas' ? 1 : 0;
    st.group.children.forEach((o) => {
      if (o.userData.door) o.visible = doorMode !== 'sin';
    });
    st.kick();
  }, [doorMode]);

  // --- Vista explotada ---
  useEffect(() => {
    anim.current.explodeGoal = explode / 100;
    stateRef.current?.kick();
  }, [explode]);

  // --- Medidas ---
  useEffect(() => {
    anim.current.dims = showDims;
    const st = stateRef.current;
    if (!st) return;
    if (st.dims) st.dims.visible = showDims;
    st.render();
  }, [showDims]);

  // --- Girar solo ---
  useEffect(() => {
    anim.current.auto = autoRotate;
    if (autoRotate) stateRef.current?.kick();
  }, [autoRotate]);

  // --- Pantalla completa (API del navegador o, si no hay, pantalla completa dentro de la página) ---
  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  useEffect(() => {
    anim.current.fs = fullscreen;
    document.documentElement.classList.toggle('v3d-lock', fullscreen && !document.fullscreenElement);
    // Espera a que se aplique el nuevo tamaño antes de medir.
    const id = requestAnimationFrame(() => stateRef.current?.resize());
    if (!fullscreen || document.fullscreenElement) return () => cancelAnimationFrame(id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('v3d-lock');
    };
  }, [fullscreen]);
  const toggleFullscreen = () => {
    if (fsApi) {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void stageRef.current?.requestFullscreen().catch(() => setFullscreen((v) => !v));
    } else {
      setFullscreen((v) => !v);
    }
  };

  const recenter = () => {
    setExplode(0);
    setAutoRotate(false);
    goTo('tres-cuartos');
  };

  const saveImage = () => {
    const st = stateRef.current;
    if (!st) return;
    st.renderer.render(st.scene, st.camera);
    st.renderer.domElement.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${unit.name || 'mueble'}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  };

  const hasDoors = result.doors.doors.length > 0 || result.drawers.length > 0;
  const W = result.size.width;
  const H = result.size.height;
  const D = result.size.depth + result.doors.extraDepth;
  const viewLabels: Record<ViewKey, string> = {
    frente: tr('Frente', 'Front'),
    'tres-cuartos': '3/4',
    lado: tr('Lado', 'Side'),
    arriba: tr('Arriba', 'Top'),
  };

  return (
    <div className="card">
      <div className="card-title">
        <h3>{tr('Vista 3D', '3D view')}</h3>
        <p>{tr('Arrastra para girar; pellizca o usa la rueda para acercar. Doble clic para centrar.', 'Drag to rotate; pinch or use the wheel to zoom. Double-click to recenter.')}</p>
      </div>
      <div ref={stageRef} className={`v3d-stage ${fullscreen ? 'is-fs' : ''} ${fullscreen && !fsApi ? 'is-pseudo-fs' : ''}`}>
        <div className="v3d-toolbar no-print">
          {hasDoors && (
            <div className="v3d-group v3d-doors">
              <Segmented
                value={doorMode}
                onChange={setDoorMode}
                options={[
                  { value: 'cerradas', label: tr('Cerrado', 'Closed') },
                  { value: 'abiertas', label: tr('Abierto', 'Open') },
                  { value: 'sin', label: tr('Sin puertas', 'No doors') },
                ]}
              />
            </div>
          )}
          <label className="v3d-group v3d-explode">
            <span className="v3d-explode-label">{tr('Vista explotada', 'Exploded view')}</span>
            <input type="range" min={0} max={100} step={1} value={explode} onChange={(e) => setExplode(Number(e.target.value))} aria-valuetext={`${explode} %`} />
            <output className="v3d-explode-value">{explode} %</output>
          </label>
          <div className="v3d-group v3d-actions">
            <button type="button" className="btn btn-sm" onClick={recenter}>
              <Icon>
                <circle cx="10" cy="10" r="6" />
                <path d="M10 1.5v3M10 15.5v3M1.5 10h3M15.5 10h3" />
              </Icon>
              {tr('Centrar', 'Recenter')}
            </button>
            {!__SINGLE_FILE__ && (
              <button type="button" className="btn btn-sm" onClick={saveImage}>
                <Icon>
                  <rect x="2.5" y="5" width="15" height="11" rx="2" />
                  <circle cx="10" cy="10.5" r="3" />
                  <path d="M7 5l1.3-2h3.4L13 5" />
                </Icon>
                {tr('Guardar imagen', 'Save image')}
              </button>
            )}
          </div>
        </div>

        <div ref={viewRef} className="viewer3d v3d-view">
          {failed ? (
            <p className="empty-note">{tr('Este navegador no puede mostrar 3D (WebGL desactivado).', 'This browser cannot show 3D (WebGL is disabled).')}</p>
          ) : (
            <div
              ref={mountRef}
              className="v3d-canvas"
              role="img"
              aria-label={tr(`Vista 3D de ${unit.name}`, `3D view of ${unit.name}`)}
              onDoubleClick={recenter}
            />
          )}
          <div className="v3d-labels" aria-hidden={!showDims}>
            <span ref={(el) => void (labelRefs.current.w = el)} className="v3d-dim">
              {mm(W)} mm
            </span>
            <span ref={(el) => void (labelRefs.current.h = el)} className="v3d-dim">
              {mm(H)} mm
            </span>
            <span ref={(el) => void (labelRefs.current.d = el)} className="v3d-dim">
              {mm(D)} mm
            </span>
          </div>
          {!failed && (
            <>
              <div className="v3d-overlay v3d-overlay-top no-print">
                <div className="v3d-views" role="group" aria-label={tr('Vistas de cámara', 'Camera views')}>
                  {(Object.keys(VIEWS) as ViewKey[]).map((k) => (
                    <button key={k} type="button" className={`v3d-view-btn ${view === k ? 'is-on' : ''}`} aria-pressed={view === k} onClick={() => goTo(k)}>
                      {VIEW_ICONS[k]}
                      <span>{viewLabels[k]}</span>
                    </button>
                  ))}
                </div>
                <div className="v3d-chips">
                <button type="button" className={`v3d-chip ${showDims ? 'is-on' : ''}`} aria-pressed={showDims} onClick={() => setShowDims((v) => !v)}>
                  <Icon>
                    <path d="M3 15L15 3M3 15l2.5-.2M3 15l.2-2.5M15 3l-2.5.2M15 3l-.2 2.5" />
                    <path d="M6.5 11.5l1.2 1.2M9 9l1.2 1.2M11.5 6.5l1.2 1.2" />
                  </Icon>
                  {tr('Medidas', 'Dimensions')}
                </button>
                <button type="button" className={`v3d-chip ${autoRotate ? 'is-on' : ''}`} aria-pressed={autoRotate} onClick={() => setAutoRotate((v) => !v)}>
                  <Icon>
                    <path d="M16 10a6 6 0 1 1-2-4.5" />
                    <path d="M14.5 2.5v3.2h-3.2" />
                  </Icon>
                  {tr('Girar solo', 'Auto-rotate')}
                </button>
                <button
                  type="button"
                  className="v3d-chip v3d-chip-icon"
                  onClick={toggleFullscreen}
                  aria-label={fullscreen ? tr('Salir de pantalla completa', 'Exit full screen') : tr('Pantalla completa', 'Full screen')}
                  title={fullscreen ? tr('Salir de pantalla completa', 'Exit full screen') : tr('Pantalla completa', 'Full screen')}
                >
                  {fullscreen ? (
                    <Icon>
                      <path d="M7.5 3v4.5H3M12.5 3v4.5H17M7.5 17v-4.5H3M12.5 17v-4.5H17" />
                    </Icon>
                  ) : (
                    <Icon>
                      <path d="M3 7.5V3h4.5M17 7.5V3h-4.5M3 12.5V17h4.5M17 12.5V17h-4.5" />
                    </Icon>
                  )}
                </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      <div className="legend">
        <span>
          <i className="swatch" style={{ background: looks.exterior.hex }} /> Exterior: {materialFor(m, 'exterior').color || tr('sin color', 'no color')}
        </span>
        {m.interior.enabled && (
          <span>
            <i className="swatch" style={{ background: looks.interior.hex }} /> Interior: {m.interior.color}
          </span>
        )}
        <span className="muted">{tr('Colores aproximados: el tablero real puede verse distinto.', 'Approximate colors: the real board may look different.')}</span>
      </div>
    </div>
  );
}
