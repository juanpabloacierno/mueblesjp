import { describe, expect, it } from 'vitest';
import { buildAssembly } from './assembly';
import { summarize } from './cutlist';
import { DEFAULT_LEGS, PRESETS, createFromPreset, normalizeUnit } from './defaults';
import { setLang } from './i18n';
import { legsPerRow } from './legs';
import { resolveUnit } from './resolve';
import { buildScene } from './scene';
import { computeShelfUnit } from './shelf';
import { buildShoppingList } from './shopping';
import { buildSteps } from './steps';
import type { LegModel, ShelfUnit } from './types';

setLang('es');

function preset(key: string, tweak: (u: ShelfUnit) => void = () => {}): ShelfUnit {
  const u = createFromPreset(PRESETS.find((p) => p.key === key)!);
  tweak(u);
  return u;
}

const onLegs =
  (height = 110, model: LegModel = 'plastica-100') =>
  (u: ShelfUnit) =>
    void (u.legs = { enabled: true, model, height });

function all(unit: ShelfUnit) {
  const built = resolveUnit(unit);
  const r = computeShelfUnit(built);
  const summary = summarize(built, r.pieces);
  return { built, r, summary, shopping: buildShoppingList(built, r, summary), plan: buildAssembly(built, r, summary), steps: buildSteps(built, r, summary) };
}

describe('patas regulables', () => {
  it('el alto total incluye las patas: laterales más cortos y piso elevado', () => {
    const r = computeShelfUnit(preset('biblioteca', onLegs(110)));
    expect(r.size.height).toBe(1800);
    // Lateral de 1800 − 110 mm, con tapacanto arriba (techo entre laterales) y abajo (se ve sobre las patas).
    expect(r.pieces.find((p) => p.name === 'Lateral')).toMatchObject({ qty: 2, length: 1690, width: 297, edges: { long: 1, short: 2 } });
    expect(r.interior.baseY).toBe(128);
    expect(r.interior.height).toBe(1800 - 18 - 128);
    expect(r.panels.filter((p) => p.role === 'lateral').every((p) => p.y === 110 && p.h === 1690)).toBe(true);
    expect(r.panels.find((p) => p.role === 'piso')?.y).toBe(110);
    // Fondo clavado: de la base de la caja al techo, 1 mm adentro de cada borde.
    expect(r.pieces.find((p) => p.name === 'Fondo')).toMatchObject({ length: 1688, width: 798 });
    // Los estantes se reparten en la caja, más baja.
    const shelves = r.columns[0].shelves;
    expect(shelves[0].bottom).toBeGreaterThan(128);
    expect(r.columns[0].gaps.reduce((a, b) => a + b, 0) + shelves.length * 18).toBe(r.interior.height);
  });

  it('las patas reemplazan al zócalo', () => {
    const u = preset('biblioteca', onLegs(110));
    expect(u.plinth.enabled).toBe(true);
    const r = computeShelfUnit(u);
    expect(r.pieces.some((p) => p.name.startsWith('Zócalo'))).toBe(false);
    expect(r.panels.some((p) => p.role === 'zocalo')).toBe(false);
    expect(resolveUnit(u).plinth.enabled).toBe(false);
  });

  it('cambiar el alto de las patas cambia el alto de la caja y del interior', () => {
    const low = computeShelfUnit(preset('biblioteca', onLegs(100)));
    const high = computeShelfUnit(preset('biblioteca', onLegs(130)));
    expect(low.pieces.find((p) => p.name === 'Lateral')!.length - high.pieces.find((p) => p.name === 'Lateral')!.length).toBe(30);
    expect(low.interior.height - high.interior.height).toBe(30);
    expect(high.size.height).toBe(low.size.height);
  });

  it('reparte las patas en dos filas, cada 700 mm como mucho', () => {
    expect(legsPerRow(600)).toBe(2);
    expect(legsPerRow(800)).toBe(2);
    expect(legsPerRow(1500)).toBe(3);
    expect(legsPerRow(1600)).toBe(4);
    const r = computeShelfUnit(preset('biblioteca', onLegs()));
    expect(r.legs).toEqual({
      model: 'plastica-100',
      height: 110,
      positions: [
        { x: 50, z: 53 },
        { x: 750, z: 53 },
        { x: 50, z: 240 },
        { x: 750, z: 240 },
      ],
    });
    const wide = computeShelfUnit(preset('placard-batiente', onLegs()));
    const front = wide.legs!.positions.filter((p) => p.z === wide.size.depth - 60);
    expect(front).toHaveLength(legsPerRow(wide.size.width));
    const xs = front.map((p) => p.x);
    expect(xs[0]).toBe(50);
    expect(xs[xs.length - 1]).toBe(wide.size.width - 50);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeLessThanOrEqual(700);
  });

  it('escritorio: patas bajo la cajonera y bajo el lateral suelto', () => {
    const r = computeShelfUnit(preset('escritorio-cajonera', onLegs(110)));
    // Cajonera de 400 + lateral interior: dos por fila. El lateral izquierdo, suelto: una adelante y otra atrás.
    expect(r.legs!.positions.filter((p) => p.x === 9)).toHaveLength(2);
    expect(r.legs!.positions).toHaveLength(6);
    const inner = r.pieces.find((p) => p.name === 'Lateral interior')!;
    expect(inner.length).toBe(r.columnsTop - 110);
    expect(inner.edges.short).toBe(1);
    expect(r.warnings.some((w) => w.level === 'info' && /taco/.test(w.text))).toBe(true);
    // El hueco para las piernas sigue midiendo del suelo a la tapa.
    expect(r.knees[0].height).toBe(r.columnsTop);
  });

  it('escritorio de tapa y dos laterales: dos patas bajo cada lateral', () => {
    const r = computeShelfUnit(preset('escritorio-simple', onLegs(20, 'nivelador')));
    expect(r.legs!.positions.map((p) => p.x)).toEqual([9, 1191, 9, 1191]);
    // Tapa sobre los laterales: 750 − 18 − 20.
    expect(r.pieces.find((p) => p.name === 'Lateral')).toMatchObject({ length: 712, edges: { short: 1 } });
    // Los niveladores se enroscan en el canto: no hace falta el taco.
    expect(r.warnings.some((w) => /taco/.test(w.text))).toBe(false);
  });

  it('puertas y frentes superpuestos arrancan en la base de la caja', () => {
    const r = computeShelfUnit(preset('biblioteca-puertas', onLegs(120)));
    const plain = computeShelfUnit(preset('biblioteca-puertas', (u) => void (u.plinth.enabled = false)));
    const low = (x: typeof r) => Math.min(...x.doors.doors.map((d) => d.y));
    expect(low(r) - low(plain)).toBe(120);
    const drawers = computeShelfUnit(preset('comoda', onLegs(100)));
    const flat = computeShelfUnit(preset('comoda', (u) => void (u.plinth.enabled = false)));
    expect(Math.min(...drawers.drawers.flatMap((d) => d.fronts)) - Math.min(...flat.drawers.flatMap((d) => d.fronts))).toBe(100);
  });

  it('avisa si el alto no entra en el rango de la pata y si no queda lugar', () => {
    const out = computeShelfUnit(preset('biblioteca', onLegs(200, 'plastica-100')));
    expect(out.warnings.some((w) => w.level === 'aviso' && /regula de 100 a 130 mm/.test(w.text))).toBe(true);
    expect(computeShelfUnit(preset('biblioteca', onLegs(200, 'otra'))).warnings.some((w) => /regula/.test(w.text))).toBe(false);
    const short = computeShelfUnit(preset('biblioteca', (u) => {
      onLegs(110)(u);
      u.height = 150;
    }));
    expect(short.pieces).toHaveLength(0);
    expect(short.warnings[0].text).toMatch(/patas de 110 mm/);
  });

  it('lista de compras: patas y tornillos en lugar de regatones', () => {
    const { shopping, r } = all(preset('biblioteca', onLegs()));
    const get = (k: string) => shopping.find((i) => i.key === k);
    expect(get('pata-plastica-100')).toMatchObject({ qty: 4, unit: 'u', category: 'herrajes' });
    expect(get('regaton')).toBeUndefined();
    expect(r.counts.legScrews).toBe(16);
    expect(get('tornillo-3.5x16')?.note).toMatch(/4 por pata/);
    const lev = all(preset('biblioteca', onLegs(20, 'nivelador')));
    expect(lev.shopping.find((i) => i.key === 'pata-nivelador')?.qty).toBe(4);
    expect(lev.shopping.find((i) => i.key === 'tuerca-insercion-m8')?.qty).toBe(4);
    expect(lev.r.counts.legScrews).toBe(0);
    // Sin patas ni zócalo siguen los regatones.
    const bare = all(preset('biblioteca', (u) => void (u.plinth.enabled = false)));
    expect(bare.shopping.some((i) => i.key === 'regaton')).toBe(true);
  });

  it('dibujo 3D y armado: la caja apoya sobre las patas', () => {
    const { built, r, plan, steps } = all(preset('biblioteca', onLegs(110)));
    const scene = buildScene(built, r);
    const legs = scene.filter((b) => b.name === 'Pata');
    expect(legs).toHaveLength(8);
    expect(Math.max(...legs.map((b) => b.y + b.h))).toBe(110);
    expect(scene.filter((b) => b.name === 'Lateral').every((b) => b.y === 110 && b.h === 1690)).toBe(true);
    expect(scene.find((b) => b.name === 'Fondo')).toMatchObject({ y: 111, h: 1688 });
    const keys = plan.steps.map((s) => s.key);
    expect(keys.indexOf('a-patas')).toBeGreaterThan(keys.indexOf('a-fondo'));
    expect(keys.indexOf('a-patas')).toBeLessThan(keys.indexOf('a-parar'));
    expect(keys).not.toContain('a-resto');
    const step = plan.steps.find((s) => s.key === 'a-patas')!;
    expect(step.hardware).toEqual([
      { kind: 'pata', label: 'Pata plástica regulable de 100 mm', qty: 4 },
      { kind: 'tornillo-chico', label: 'Tornillo 3,5 × 16', qty: 16 },
    ]);
    expect(steps.find((s) => s.key === 'patas')?.detail).toMatch(/a 110 mm del suelo/);
  });

  it('empotrado que se arma de pie: las patas van primero', () => {
    const u = preset('biblioteca-empotrada', onLegs(110));
    const { r, plan, steps } = all(u);
    // Hueco de 2500 mm y diagonal del lateral de más de 2500: la caja se arma de pie.
    expect(r.diagonal).toBeGreaterThan(u.niche.height);
    expect(steps.find((s) => s.key === 'caja')?.title).toMatch(/de pie/);
    expect(plan.steps[0].key).toBe('a-patas');
    expect(steps.findIndex((s) => s.key === 'patas')).toBeLessThan(steps.findIndex((s) => s.key === 'caja'));
    expect(steps.find((s) => s.key === 'patas')?.detail).toMatch(/empieza por las patas/);
  });

  it('muebles guardados sin patas se completan', () => {
    const saved = preset('biblioteca') as Partial<ShelfUnit>;
    delete saved.legs;
    expect(normalizeUnit(saved).legs).toEqual(DEFAULT_LEGS);
    const broken = normalizeUnit({ ...saved, legs: { enabled: true, model: 'x' as LegModel, height: -5 } });
    expect(broken.legs).toEqual({ enabled: true, model: DEFAULT_LEGS.model, height: DEFAULT_LEGS.height });
  });
});
