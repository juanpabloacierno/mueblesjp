import { describe, expect, it } from 'vitest';
import { buildAssembly } from './assembly';
import { summarize } from './cutlist';
import { PRESETS, column, createFromPreset } from './defaults';
import { setLang } from './i18n';
import { buildScene } from './scene';
import { computeShelfUnit, laminationScrew, laminationScrewSize, maxShelfSpan } from './shelf';
import { buildShoppingList } from './shopping';
import type { ShelfUnit } from './types';

setLang('es');

function preset(key: string, tweak: (u: ShelfUnit) => void = () => {}): ShelfUnit {
  const u = createFromPreset(PRESETS.find((p) => p.key === key)!);
  tweak(u);
  return u;
}

/** Librero 800 × 1800 × 300 con los 4 estantes móviles dobles. */
const doubled = (u: ShelfUnit) => void (u.columns[0].doubleShelves = true);

describe('estantes de doble espesor', () => {
  it('cada estante son dos capas iguales en el despiece', () => {
    const r = computeShelfUnit(preset('biblioteca', doubled));
    expect(r.pieces.find((p) => p.name === 'Estante móvil')).toBeUndefined();
    const p = r.pieces.find((x) => x.name === 'Estante móvil doble')!;
    expect(p).toMatchObject({ qty: 8, length: 762, width: 297, thickness: 18, edges: { long: 1, short: 0 } });
    expect(p.notes[0]).toMatch(/2 capas por estante/);
  });

  it('ocupan el doble de alto y los huecos se reparten con eso', () => {
    const single = computeShelfUnit(preset('biblioteca'));
    const r = computeShelfUnit(preset('biblioteca', doubled));
    const col = r.columns[0];
    expect(col.shelves.every((s) => s.double && s.top - s.bottom === 36)).toBe(true);
    // Alto interior de 1694 mm: 4 estantes de 36 y 5 huecos de 310.
    expect(col.gaps).toEqual([310, 310, 310, 310, 310]);
    expect(col.gaps.reduce((a, b) => a + b, 0) + 4 * 36).toBe(single.columns[0].gaps.reduce((a, b) => a + b, 0) + 4 * 18);
    // Cada hueco empieza en la cara de arriba del estante de abajo.
    expect(col.compartments[1].bottom).toBe(col.shelves[0].top);
    // En el plano se dibujan las dos capas.
    expect(r.panels.filter((p) => p.role === 'estante-movil')).toHaveLength(8);
  });

  it('en 3D son dos tablas apiladas con el mismo nombre que en el despiece', () => {
    const u = preset('biblioteca', doubled);
    const r = computeShelfUnit(u);
    const boxes = buildScene(u, r).filter((b) => b.name === 'Estante móvil doble');
    expect(boxes).toHaveLength(8);
    const shelf = r.columns[0].shelves[0];
    expect(boxes.filter((b) => b.y === shelf.bottom || b.y === shelf.bottom + 18)).toHaveLength(2);
  });

  it('el aviso de estantes largos sugiere hacerlos dobles, y con dobles desaparece', () => {
    const wide = (u: ShelfUnit) => {
      u.width = 1100;
    };
    const single = computeShelfUnit(preset('biblioteca', wide));
    expect(single.warnings.some((w) => /hazlos dobles \(aguantan hasta 1200 mm\)/.test(w.text))).toBe(true);
    const r = computeShelfUnit(
      preset('biblioteca', (u) => {
        wide(u);
        doubled(u);
      }),
    );
    expect(r.warnings.some((w) => /mm de luz/.test(w.text))).toBe(false);
    // Más allá de lo que aguanta un estante doble, pide un divisor.
    const tooWide = computeShelfUnit(
      preset('biblioteca', (u) => {
        u.width = 1400;
        doubled(u);
      }),
    );
    expect(tooWide.warnings.some((w) => /Aun dobles, conviene no pasar de 1200 mm/.test(w.text))).toBe(true);
  });

  it('luz máxima y tornillos que unen las capas según el espesor', () => {
    expect(maxShelfSpan(18)).toBe(800);
    expect(maxShelfSpan(18, true)).toBe(1200);
    expect(laminationScrew(18)).toEqual({ diameter: 4, length: 30 });
    expect(laminationScrew(15)).toEqual({ diameter: 4, length: 25 });
    expect(laminationScrew(10)).toEqual({ diameter: 3.5, length: 16 });
    expect(laminationScrewSize(15)).toBe('4 × 25');
  });

  it('los estantes fijos dobles llevan una fila de tornillos por capa', () => {
    const fixed = (u: ShelfUnit) => void (u.columns[0].shelfType = 'fijo');
    const single = computeShelfUnit(preset('biblioteca', fixed));
    const r = computeShelfUnit(
      preset('biblioteca', (u) => {
        fixed(u);
        doubled(u);
      }),
    );
    const spj = r.counts.screwsPerJoint;
    expect(r.counts.screws - single.counts.screws).toBe(4 * 2 * spj);
    // 2 filas de 4 tornillos (764 mm) por estante.
    expect(r.counts.laminationScrews).toBe(4 * 8);
  });

  it('armado: los pernos van por estante, no por capa, y suma los tornillos de las capas', () => {
    const u = preset('biblioteca', doubled);
    const r = computeShelfUnit(u);
    const a = buildAssembly(u, r, summarize(u, r.pieces));
    const step = a.steps.find((s) => s.key === 'a-moviles')!;
    expect(step.title).toBe('Estantes móviles');
    expect(step.detail).toMatch(/Primero arma cada estante doble/);
    expect(step.pieces).toEqual([{ code: r.pieces.find((p) => p.name === 'Estante móvil doble')!.code, name: 'Estante móvil doble', qty: 8 }]);
    expect(step.hardware).toEqual([
      { kind: 'perno', label: 'Perno de estante', qty: 16 },
      { kind: 'tornillo-corto', label: 'Tornillo 4 × 30', qty: 32 },
    ]);
  });

  it('compras: tornillos para las capas y la cola pasa a ser necesaria', () => {
    const single = preset('biblioteca');
    const u = preset('biblioteca', doubled);
    const list = (unit: ShelfUnit) => {
      const r = computeShelfUnit(unit);
      return buildShoppingList(unit, r, summarize(unit, r.pieces));
    };
    const before = list(single);
    const after = list(u);
    expect(before.find((i) => i.key === 'tornillo-4x30')).toBeUndefined();
    expect(after.find((i) => i.key === 'tornillo-4x30')).toMatchObject({ qty: 32, defaultOn: true });
    expect(after.find((i) => i.key === 'cola-vinilica')).toMatchObject({ defaultOn: true });
    expect(after.find((i) => i.key === 'perno-estante')!.qty).toBe(16);
    // Con melamina de 15 mm el tornillo es más corto y va aparte.
    const thin = preset('biblioteca', (x) => {
      doubled(x);
      x.material.thickness = 15;
    });
    expect(list(thin).find((i) => i.key === 'tornillo-4x25')).toMatchObject({ qty: 32 });
  });

  it('con "mismos estantes" todas las columnas usan los dobles de la primera', () => {
    const u = preset('biblioteca-doble', (x) => {
      x.columns[0].doubleShelves = true;
      x.columns[1] = { ...column(2, 'movil'), doubleShelves: false };
    });
    const r = computeShelfUnit(u);
    expect(r.columns.every((c) => c.shelves.every((s) => s.double))).toBe(true);
  });
});
