import { describe, expect, it } from 'vitest';
import { buildAssembly } from './assembly';
import { summarize } from './cutlist';
import { PRESETS, createFromPreset } from './defaults';
import { resolveUnit } from './resolve';
import { computeShelfUnit } from './shelf';
import type { Piece } from './types';
import {
  assemblyKeys,
  assemblyProgress,
  clampPage,
  cutKey,
  cutProgress,
  filterCuts,
  firstPendingPage,
  pageDone,
  pageKeys,
  workshopPages,
} from './workshop';

function setup(key = 'biblioteca') {
  const unit = resolveUnit(createFromPreset(PRESETS.find((p) => p.key === key)!));
  const r = computeShelfUnit(unit);
  const summary = summarize(unit, r.pieces);
  return { unit, r, plan: buildAssembly(unit, r, summary) };
}

describe('modo taller: cortes', () => {
  it('la clave del corte no depende de la letra', () => {
    const { r } = setup();
    const p = r.pieces[0];
    const renamed: Piece = { ...p, code: 'ZZ' };
    expect(cutKey(renamed)).toBe(cutKey(p));
    expect(cutKey(p)).toMatch(/^cut:Lateral\|\d+x\d+x18\|exterior$/);
    const back = r.pieces.find((x) => x.material === 'fondo')!;
    expect(cutKey(back)).toMatch(/\|fondo$/);
  });

  it('cuenta renglones y piezas, y salta las que quedaron en 0', () => {
    const { r } = setup();
    const pieces = r.pieces.map((p, i) => (i === 1 ? { ...p, qty: 0 } : p));
    const progress = { [cutKey(pieces[0])]: true };
    const c = cutProgress(pieces, progress);
    expect(c.total).toBe(pieces.length - 1);
    expect(c.done).toBe(1);
    expect(c.doneQty).toBe(pieces[0].qty);
    expect(c.totalQty).toBe(pieces.filter((_, i) => i !== 1).reduce((s, p) => s + p.qty, 0));
    expect(filterCuts(pieces, progress, 'hecho')).toEqual([pieces[0]]);
    expect(filterCuts(pieces, progress, 'falta')).toHaveLength(pieces.length - 2);
    expect(filterCuts(pieces, progress, 'todo')).toHaveLength(pieces.length - 1);
  });
});

describe('modo taller: armado', () => {
  it('la primera página junta los pasos previos', () => {
    const { plan } = setup();
    const pages = workshopPages(plan);
    expect(pages[0]).toEqual({ kind: 'prep' });
    expect(pages).toHaveLength(plan.steps.length + 1);
    expect(pageKeys(plan, pages[0])).toEqual(plan.prep.map((s) => s.key));
    expect(pageKeys(plan, pages[1])).toEqual([plan.steps[0].key]);
    expect(assemblyKeys(plan)).toHaveLength(plan.prep.length + plan.steps.length);
  });

  it('abre en el primer paso pendiente y no se sale del rango', () => {
    const { plan } = setup();
    const pages = workshopPages(plan);
    expect(firstPendingPage(plan, {})).toBe(0);
    const progress: Record<string, boolean> = Object.fromEntries(plan.prep.map((s) => [s.key, true]));
    expect(pageDone(plan, pages[0], progress)).toBe(true);
    expect(firstPendingPage(plan, progress)).toBe(1);
    const all = Object.fromEntries(assemblyKeys(plan).map((k) => [k, true]));
    expect(firstPendingPage(plan, all)).toBe(pages.length - 1);
    expect(assemblyProgress(plan, all)).toEqual({ done: assemblyKeys(plan).length, total: assemblyKeys(plan).length });
    expect(clampPage(-3, pages.length)).toBe(0);
    expect(clampPage(99, pages.length)).toBe(pages.length - 1);
    expect(clampPage(2, 0)).toBe(0);
  });
});
