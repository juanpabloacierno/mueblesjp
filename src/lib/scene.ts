import { finishFor, pieceGroup } from './catalog';
import { legType } from './legs';
import { resolveUnit } from './resolve';
import { BAR_FRONT, BAR_SPACING, SHOE_ANGLE_DEG, TOPE_HEIGHT, slopeWidth } from './shoes';
import type { Finish, ShelfUnit, ShelfUnitResult } from './types';

/**
 * Escena 3D del mueble en milímetros. Ejes: x a la derecha, y hacia arriba desde el suelo,
 * z hacia el frente (z = 0 es la pared de atrás, z = profundidad es el frente del mueble).
 */
export type SceneFinish = Finish | 'fondo' | 'metal';

export interface SceneBox {
  name: string;
  finish: SceneFinish;
  /** Esquina mínima y tamaño. */
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  /** `cylinder`: barra acostada a lo largo de x (diámetro `h`). `post`: cilindro parado (diámetro `w`). */
  shape?: 'box' | 'cylinder' | 'post';
  /** Inclinación alrededor del eje x (estantes zapateros), en radianes; sube hacia atrás. */
  tilt?: number;
  /** Puerta con bisagras: lado de giro. Corrediza: corrimiento al abrir (mm en x). Cajón: recorrido. */
  hinge?: 'izquierda' | 'derecha';
  /** Eje de giro de la puerta (x, z); el tirador usa el mismo eje que su puerta. */
  pivotX?: number;
  pivotZ?: number;
  slideX?: number;
  pullZ?: number;
}

export function buildScene(input: ShelfUnit, r: ShelfUnitResult): SceneBox[] {
  if (r.pieces.length === 0) return [];
  // Las mismas reglas que el cálculo (empotrado, hueco para las piernas).
  const unit = resolveUnit(input);
  const m = unit.material;
  const t = m.thickness;
  const tb = m.backThickness;
  const { width: W, height: H, depth: D } = r.size;
  const boxes: SceneBox[] = [];
  const fin = (name: string): SceneFinish => finishFor(m, pieceGroup(name));
  const add = (b: SceneBox) => {
    if (b.w > 0 && b.h > 0 && b.d > 0) boxes.push(b);
  };

  const back = unit.back.mode;
  const z0 = back === 'clavado' ? tb : 0; // trasera de la caja
  const zIB = D - r.interior.depth; // cara de atrás del interior (donde apoyan los estantes)
  const zh = unit.plinth.enabled ? unit.plinth.height : 0;
  // Con patas regulables la caja queda elevada.
  const lift = r.legs?.height ?? 0;
  const sideH = (unit.top === 'sobre' ? H - t : H) - lift;
  const Wi = r.interior.width;
  const caja = { z: z0, d: D - z0 };

  // --- Caja ---
  add({ name: 'Lateral', finish: fin('Lateral'), x: 0, y: lift, ...caja, w: t, h: sideH });
  add({ name: 'Lateral', finish: fin('Lateral'), x: W - t, y: lift, ...caja, w: t, h: sideH });
  if (unit.top === 'entre') add({ name: 'Techo', finish: fin('Techo'), x: t, y: H - t, ...caja, w: Wi, h: t });
  else add({ name: 'Techo', finish: fin('Techo'), x: 0, y: H - t, ...caja, w: W, h: t });
  // Piso y zócalo por tramo (sin huecos para las piernas, uno solo de lateral a lateral).
  for (const b of r.bases) add({ name: 'Piso', finish: fin('Piso'), x: b.x, y: lift + zh, ...caja, w: b.w, h: t });
  if (unit.plinth.enabled) {
    for (const b of r.bases) {
      add({ name: 'Zócalo', finish: fin('Zócalo'), x: b.x, y: 0, z: D - unit.plinth.setback - t, w: b.w, h: zh, d: t });
      if (back !== 'clavado') add({ name: 'Zócalo trasero', finish: fin('Zócalo trasero'), x: b.x, y: 0, z: z0, w: b.w, h: zh, d: t });
    }
  }
  // Patas: un pie ancho abajo y el cuerpo que se regula.
  if (r.legs) {
    const dia = legType(r.legs.model).diameter;
    const foot = Math.min(10, lift / 4);
    for (const p of r.legs.positions) {
      add({ name: 'Pata', finish: 'metal', shape: 'post', x: p.x - dia * 0.7, y: 0, z: p.z - dia * 0.7, w: dia * 1.4, h: foot, d: dia * 1.4 });
      add({ name: 'Pata', finish: 'metal', shape: 'post', x: p.x - dia / 2, y: foot, z: p.z - dia / 2, w: dia, h: lift - foot, d: dia });
    }
  }

  // --- Fondo (uno por tramo con piso) ---
  const n = r.columns.length;
  for (const b of r.bases) {
    if (back === 'clavado') {
      const left = b.from === 0 ? 0 : r.dividers[b.from - 1].left;
      const right = b.to === n - 1 ? W : r.dividers[b.to].left + t;
      add({ name: 'Fondo', finish: 'fondo', x: left + 1, y: lift + 1, z: 0, w: right - left - 2, h: H - lift - 2, d: tb });
    } else if (back === 'ranurado') {
      const g = unit.back.grooveDepth - 1;
      add({ name: 'Fondo', finish: 'fondo', x: b.x - g, y: r.interior.baseY - g, z: unit.back.grooveOffset, w: b.w + 2 * g, h: r.interior.height + 2 * g, d: tb });
    }
  }

  // --- Divisores y maletero ---
  const divDepth = (back === 'ranurado' ? r.interior.depth : D - z0) - r.frontInset;
  const divZ = D - r.frontInset - divDepth;
  const colH = r.columnsTop - r.interior.baseY;
  for (const dv of r.dividers) {
    // Junto a un hueco para las piernas el divisor es un costado que llega al suelo.
    if (dv.full) add({ name: 'Lateral interior', finish: fin('Lateral interior'), x: dv.left, y: lift, ...caja, w: t, h: r.columnsTop - lift });
    else add({ name: 'Divisor', finish: fin('Divisor'), x: dv.left, y: r.interior.baseY, z: divZ, w: t, h: colH, d: divDepth });
  }
  // Faldón: atrás de cada hueco para las piernas, debajo de la tapa.
  for (const k of r.knees) {
    if (k.modesty) add({ name: 'Faldón', finish: fin('Faldón'), x: k.x, y: k.modesty.y, z: z0, w: k.width, h: k.modesty.h, d: t });
  }
  if (r.maletero) {
    const md = back === 'ranurado' ? r.interior.depth : D - z0;
    add({ name: 'Estante maletero', finish: fin('Estante maletero'), x: t, y: r.maletero.shelfBottom, z: D - md, w: Wi, h: t, d: md });
    if (unit.maletero.dividers) {
      for (const dv of r.dividers) {
        add({ name: 'Divisor de maletero', finish: fin('Divisor de maletero'), x: dv.left, y: r.maletero.shelfTop, z: divZ, w: t, h: r.maletero.height, d: divDepth });
      }
    }
  }

  // --- Interior de cada columna ---
  for (const col of r.columns) {
    for (const s of col.shelves) {
      // Mismo nombre que en el despiece; el estante doble son dos capas.
      const name = (s.type === 'fijo' ? 'Estante fijo' : 'Estante móvil') + (s.double ? ' doble' : '');
      const gap = s.type === 'fijo' ? 0 : unit.movableClearance / 2;
      for (let layer = 0; layer < (s.double ? 2 : 1); layer++) {
        add({ name, finish: fin(name), x: col.x + gap, y: s.bottom + layer * t, z: zIB, w: col.width - 2 * gap, h: t, d: s.depth });
      }
    }
    for (const c of col.compartments) {
      const front = zIB + c.depth; // frente útil del hueco
      if (c.rod) {
        add({ name: 'Barral', finish: 'metal', shape: 'cylinder', x: col.x + 1, y: c.rod.y - 12, z: zIB + c.depth / 2 - 12, w: c.rod.length, h: 24, d: 24 });
      }
      if (c.drawers) {
        const d = c.drawers;
        const pull = d.slide * 0.75;
        // Superpuestos: el frente va por delante del mueble y la caja termina en el frente del hueco.
        const zFront = d.overlay ? D : front - t;
        const zBox = d.overlay ? front - d.slide : front - t - d.slide;
        d.fronts.forEach((fy, i) => {
          const fh = d.frontHs[i] ?? d.frontH;
          const bh = d.boxHs[i] ?? d.boxH;
          const by = d.boxBottoms[i] ?? fy + 10;
          add({ name: 'Frente de cajón', finish: fin('Frente de cajón'), x: d.x, y: fy, z: zFront, w: d.frontW, h: fh, d: t, pullZ: pull });
          add({ name: 'Lateral de cajón', finish: fin('Lateral de cajón'), x: col.x + 13, y: by, z: zBox, w: d.boxW, h: bh, d: d.slide, pullZ: pull });
          const hw = Math.min(128, d.frontW * 0.3);
          // Tirador centrado y cerca del borde de arriba; detrás de corredizas, de perfil bajo.
          add({ name: 'Tirador', finish: 'metal', x: d.x + d.frontW / 2 - hw / 2, y: fy + fh - 40, z: zFront + t, w: hw, h: 12, d: r.frontInset ? 4 : 22, pullZ: pull });
        });
      }
      if (c.shoes) {
        const z = c.shoes;
        for (const l of z.levels) {
          if (z.style === 'inclinado') {
            const tilt = (SHOE_ANGLE_DEG * Math.PI) / 180;
            const sw = slopeWidth(z.run);
            // Caja centrada en la mitad del estante inclinado.
            const zc = front - t - z.run / 2;
            const yc = (l.front + l.back) / 2 + t / 2;
            add({ name: 'Estante zapatero inclinado', finish: fin('Estante zapatero inclinado'), x: col.x, y: yc - t / 2, z: zc - sw / 2, w: col.width, h: t, d: sw, tilt });
            add({ name: 'Tope de zapatero', finish: fin('Tope de zapatero'), x: col.x, y: l.front, z: front - t, w: col.width, h: TOPE_HEIGHT, d: t });
          } else if (z.style === 'barras') {
            const fz = front - BAR_FRONT;
            add({ name: 'Barra', finish: 'metal', shape: 'cylinder', x: col.x + 1, y: l.front - 8, z: fz - 8, w: col.width - 2, h: 16, d: 16 });
            add({ name: 'Barra', finish: 'metal', shape: 'cylinder', x: col.x + 1, y: l.back - 8, z: fz - BAR_SPACING - 8, w: col.width - 2, h: 16, d: 16 });
          } else {
            add({ name: 'Estante zapatero', finish: fin('Estante zapatero'), x: col.x + 1, y: l.front, z: zIB, w: col.width - 2, h: t, d: c.depth });
          }
        }
      }
    }
  }

  // --- Puertas ---
  for (const door of r.doors.doors) {
    // Mismo nombre que en el despiece, para que coincidan las letras.
    const name = (door.track ? 'Puerta corrediza' : 'Puerta') + (door.zone === 'maletero' ? ' de maletero' : '');
    const finish = fin(name);
    if (door.track) {
      // Hoja de adelante a 4 mm del frente; la de atrás, 4 mm más adentro.
      const zf = door.track === 'delantero' ? D - 4 - t : D - 8 - 2 * t;
      const n = r.doors.doors.filter((x) => x.zone === door.zone).length;
      const idx = r.doors.doors.filter((x) => x.zone === door.zone).indexOf(door);
      // Al abrir, las hojas de adelante se corren sobre la de su izquierda.
      const slideX = door.track === 'delantero' ? -(door.w - unit.doors.overlap) : idx === n - 1 && n > 2 ? -(door.w - unit.doors.overlap) : 0;
      add({ name, finish, x: door.x, y: door.y, z: zf, w: door.w, h: door.h, d: t, slideX });
    } else {
      const mount = unit.doors.mount === 'superpuesta';
      const hinge = door.hingeSide ?? 'izquierda';
      const pivot = { hinge, pivotX: hinge === 'izquierda' ? door.x : door.x + door.w, pivotZ: D };
      add({ name, finish, x: door.x, y: door.y, z: mount ? D : D - t, w: door.w, h: door.h, d: t, ...pivot });
      const hl = Math.min(128, door.h * 0.3);
      const hx = door.hingeSide === 'izquierda' ? door.x + door.w - 46 : door.x + 34;
      const hy = door.y + door.h > 1100 ? Math.min(Math.max(1000, door.y + hl), door.y + door.h - hl) - hl / 2 : door.y + door.h - 40 - hl;
      add({ name: 'Tirador', finish: 'metal', x: hx, y: hy, z: mount ? D + t : D, w: 12, h: hl, d: 22, ...pivot });
    }
  }
  return boxes;
}

/** Caja que envuelve toda la escena (para encuadrar la cámara). */
export function sceneBounds(boxes: SceneBox[]) {
  const min = { x: Infinity, y: Infinity, z: Infinity };
  const max = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (const b of boxes) {
    min.x = Math.min(min.x, b.x);
    min.y = Math.min(min.y, b.y);
    min.z = Math.min(min.z, b.z);
    max.x = Math.max(max.x, b.x + b.w);
    max.y = Math.max(max.y, b.y + b.h);
    max.z = Math.max(max.z, b.z + b.d);
  }
  return { min, max };
}
