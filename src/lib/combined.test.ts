import { describe, expect, it } from 'vitest';
import { analyzeProject, combineProjects, combinedCsv, combinedText } from './combined';
import { pieceKey } from './cutlist';
import { PRESETS, createFromPreset } from './defaults';
import { CUT_KEY, boardKey } from './shopping';
import type { ShelfUnit } from './types';

const preset = (key: string): ShelfUnit => createFromPreset(PRESETS.find((p) => p.key === key)!);

describe('pedido combinado', () => {
  it('dos cómodas juntas nunca necesitan más tableros que por separado', () => {
    const a = preset('comoda');
    const b = preset('comoda');
    const r = combineProjects([a, b], {});
    const alone = analyzeProject(a).sheets;
    expect(r.separateSheets).toBe(alone * 2);
    expect(r.sheets).toBeLessThanOrEqual(r.separateSheets);
    expect(r.savedSheets).toBe(r.separateSheets - r.sheets);
    expect(r.unplaced).toBe(0);
    // Melamina y fondo, cada uno con las piezas de los dos muebles.
    expect(r.materials.map((m) => m.kind)).toEqual(['melamina', 'fondo']);
    expect(r.materials[0].units).toEqual([1, 2]);
    // Cada pieza se identifica con el número de mueble y su letra.
    expect(r.materials[0].pieces.some((p) => p.code === '1A')).toBe(true);
    expect(r.materials[0].pieces.some((p) => p.code === '2A')).toBe(true);
  });

  it('los muebles chicos juntos ahorran tableros', () => {
    const r = combineProjects([preset('mesa-noche'), preset('mesa-noche'), preset('cajonera')], {});
    expect(r.sheets).toBeLessThan(r.separateSheets);
    expect(r.savedSheets).toBeGreaterThan(0);
  });

  it('suma los mismos ítems, cuenta las herramientas una vez y usa los tableros del pedido junto', () => {
    const a = preset('comoda');
    const b = preset('comoda');
    const one = analyzeProject(a).shopping;
    const r = combineProjects([a, b], {});
    const qty = (key: string) => r.shopping.find((it) => it.key === key)?.qty;
    const slide = one.find((it) => it.key.startsWith('corredera'))!;
    expect(qty(slide.key)).toBe(slide.qty * 2);
    const tool = one.find((it) => it.category === 'herramientas')!;
    expect(qty(tool.key)).toBe(tool.qty);
    // Tableros y servicio de corte: los del pedido junto.
    const mel = r.materials[0];
    expect(qty(boardKey(a.material))).toBe(mel.pack.sheets.length);
    expect(qty(CUT_KEY)).toBe(r.sheets);
    // Sin claves repetidas.
    expect(new Set(r.shopping.map((it) => it.key)).size).toBe(r.shopping.length);
  });

  it('respeta los cambios a mano del despiece', () => {
    const a = preset('comoda');
    const before = combineProjects([a], {}).materials[0].pack.sheets.flatMap((s) => s.placements).length;
    const lateral = analyzeProject(a).pieces.find((p) => p.name === 'Lateral')!;
    a.pieceEdits = { [pieceKey(lateral)]: { qty: 0 } };
    const after = combineProjects([a], {}).materials[0].pack.sheets.flatMap((s) => s.placements).length;
    expect(after).toBe(before - lateral.qty);
  });

  it('tableros de otro color van aparte', () => {
    const a = preset('comoda');
    const b = preset('comoda');
    b.material = { ...b.material, color: 'Negro' };
    const r = combineProjects([a, b], {});
    expect(r.materials.filter((m) => m.kind === 'melamina')).toHaveLength(2);
    // El fondo es el mismo: va junto.
    expect(r.materials.filter((m) => m.kind === 'fondo')).toHaveLength(1);
  });

  it('calcula el total con los precios y nunca supera a la suma por separado', () => {
    const a = preset('mesa-noche');
    const b = preset('mesa-noche');
    const prices = { [boardKey(a.material)]: 100000, [CUT_KEY]: 5000 };
    const r = combineProjects([a, b], prices);
    const boards = r.shopping.find((it) => it.key === boardKey(a.material))!.qty;
    expect(r.totals.byCategory.placas).toBe(boards * 100000 + r.sheets * 5000);
    expect(r.totals.total).toBeLessThanOrEqual(r.totals.separateTotal);
    expect(r.totals.missingPrice).toBeGreaterThan(0);
  });

  it('arma el texto y el CSV de lo marcado', () => {
    const r = combineProjects([preset('comoda'), preset('mesa-noche')], {});
    const text = combinedText(r, {});
    expect(text).toContain('*Pedido combinado: Cómoda, Mesa de noche*');
    expect(text).toContain('1 = Cómoda');
    const csv = combinedCsv(r, {});
    expect(csv.split('\n')[0]).toBe('Rubro;Ítem;Cantidad;Unidad;Precio;Subtotal;Nota');
    expect(csv.split('\n').length).toBe(1 + r.shopping.filter((it) => it.checked).length);
  });

  it('deja afuera los muebles con errores', () => {
    const bad = preset('comoda');
    bad.width = 10;
    const r = combineProjects([preset('comoda'), bad], {});
    expect(r.projects.map((p) => p.ok)).toEqual([true, false]);
    expect(r.materials[0].units).toEqual([1]);
  });
});
