import { describe, expect, it } from 'vitest';
import { applyPieceEdits, cutListCsv, cutListText, pieceKey, pieceLabel, summarize } from './cutlist';
import { PRESETS, createFromPreset, normalizeUnit } from './defaults';
import { setLang } from './i18n';
import { computeShelfUnit } from './shelf';
import { buildShoppingList } from './shopping';
import type { PieceEdits, ShelfUnit } from './types';

setLang('es');

function setup(edits: (r: ReturnType<typeof computeShelfUnit>) => PieceEdits = () => ({})) {
  const unit = createFromPreset(PRESETS.find((p) => p.key === 'biblioteca')!);
  const r = computeShelfUnit(unit);
  unit.pieceEdits = edits(r);
  const e = applyPieceEdits(r.pieces, unit.pieceEdits);
  return { unit, r, e, summary: summarize(unit, e.pieces) };
}

const keyOf = (r: ReturnType<typeof computeShelfUnit>, name: string) => pieceKey(r.pieces.find((p) => p.name === name)!);

describe('despiece editado a mano', () => {
  it('sin cambios, las piezas quedan igual', () => {
    const { r, e } = setup();
    expect(e.pieces).toEqual(r.pieces);
    expect(e.edited).toBe(0);
    expect(e.stale).toEqual([]);
  });

  it('la cantidad nueva entra en el cálculo de tableros y tapacanto', () => {
    const base = setup();
    const { e, summary } = setup((r) => ({ [keyOf(r, 'Estante móvil')]: { qty: 20 } }));
    const shelf = e.pieces.find((p) => p.name === 'Estante móvil')!;
    expect(shelf).toMatchObject({ qty: 20, calcQty: 4, code: base.r.pieces.find((p) => p.name === 'Estante móvil')!.code });
    expect(e.edited).toBe(1);
    const placed = (s: typeof summary) => s.melamina.pack.sheets.reduce((n, sh) => n + sh.placements.filter((p) => p.ref === shelf.code).length, 0);
    expect(placed(base.summary)).toBe(4);
    expect(placed(summary)).toBe(20);
    expect(summary.melamina.pack.sheets.length).toBeGreaterThan(base.summary.melamina.pack.sheets.length);
    expect(summary.edgeMeters).toBeCloseTo(base.summary.edgeMeters + (16 * 762) / 1000, 5);
  });

  it('con cantidad 0 la pieza no se corta ni se pide', () => {
    const { unit, e, summary } = setup((r) => ({ [keyOf(r, 'Zócalo')]: { qty: 0 } }));
    const z = e.pieces.find((p) => p.name === 'Zócalo')!;
    expect(z.qty).toBe(0);
    expect(summary.melamina.pack.sheets.flatMap((s) => s.placements).some((p) => p.ref === z.code)).toBe(false);
    expect(cutListText(unit, summary)).not.toMatch(/Zócalo:/);
    expect(cutListCsv(unit, e.pieces)).not.toMatch(/Zócalo;/);
  });

  it('el nombre escrito a mano se muestra y se exporta, sin cambiar el nombre interno', () => {
    const { unit, e, summary } = setup((r) => ({ [keyOf(r, 'Estante móvil')]: { name: '  Estante para libros ' } }));
    const shelf = e.pieces.find((p) => p.name === 'Estante móvil')!;
    expect(shelf.label).toBe('Estante para libros');
    expect(shelf.calcQty).toBeUndefined();
    expect(pieceLabel(shelf)).toBe('Estante para libros');
    expect(cutListText(unit, summary)).toMatch(new RegExp(`${shelf.code}\\) Estante para libros: 4 u\\.`));
    expect(cutListCsv(unit, e.pieces)).toMatch(/;Estante para libros;4;/);
  });

  it('las compras usan los tableros recalculados', () => {
    const { unit, r, summary } = setup((x) => ({ [keyOf(x, 'Estante móvil')]: { qty: 20 } }));
    const board = buildShoppingList(unit, r, summary).find((i) => i.category === 'placas' && i.unit === 'placa')!;
    expect(board.qty).toBe(summary.melamina.pack.sheets.length);
  });

  it('los cambios de piezas que ya no existen quedan aparte y vuelven si se vuelve a la medida', () => {
    const unit = createFromPreset(PRESETS.find((p) => p.key === 'biblioteca')!);
    const r = computeShelfUnit(unit);
    unit.pieceEdits = { [keyOf(r, 'Estante móvil')]: { qty: 6 } };
    const wider: ShelfUnit = { ...unit, width: 900 };
    const e = applyPieceEdits(computeShelfUnit(wider).pieces, unit.pieceEdits);
    expect(e.edited).toBe(0);
    expect(e.stale).toHaveLength(1);
    expect(applyPieceEdits(r.pieces, unit.pieceEdits).pieces.find((p) => p.name === 'Estante móvil')!.qty).toBe(6);
  });

  it('al cargar se descartan cambios inválidos', () => {
    const unit = normalizeUnit({
      ...createFromPreset(PRESETS.find((p) => p.key === 'biblioteca')!),
      pieceEdits: { a: { qty: 3.7 }, b: { qty: -1 }, c: { name: '   ' }, d: { name: 'Repisa', qty: 2 }, e: null } as unknown as PieceEdits,
    });
    expect(unit.pieceEdits).toEqual({ a: { qty: 3 }, d: { qty: 2, name: 'Repisa' } });
    // Muebles guardados antes de existir esta opción.
    const { pieceEdits: _, ...old } = createFromPreset(PRESETS.find((p) => p.key === 'biblioteca')!);
    expect(normalizeUnit(old).pieceEdits).toEqual({});
  });
});
