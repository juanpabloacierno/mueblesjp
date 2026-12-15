import { backLabel, boardLabel, isRawBoard } from './catalog';
import { applyPieceEdits, cutSize, pieceLabel, summarize, type MaterialPlan, type Summary } from './cutlist';
import { mm, money, num } from './format';
import { getLang, tr } from './i18n';
import { packPieces, type PackItem } from './packing';
import { resolveUnit } from './resolve';
import { computeShelfUnit } from './shelf';
import {
  CATEGORIES,
  CUT_KEY,
  backBoardKey,
  boardKey,
  buildShoppingList,
  edgeKey,
  formatQty,
  isChecked,
  shoppingTotals,
  unitLabel,
  type PriceList,
  type ShoppingCategory,
  type ShoppingItem,
} from './shopping';
import type { Piece, ShelfUnit } from './types';

/**
 * Pedido combinado: corta y compra varios muebles juntos. Las piezas de todos los muebles que
 * usan el mismo tablero (marca, tipo, color, espesor y medida) se acomodan juntas, así sobra
 * menos; la lista de compras suma los mismos ítems y las herramientas se cuentan una vez.
 */

export interface ProjectAnalysis {
  unit: ShelfUnit;
  /** Piezas con los cambios a mano del despiece. */
  pieces: Piece[];
  summary: Summary;
  shopping: ShoppingItem[];
  /** Tableros (melamina y fondo) si se compra este mueble solo. */
  sheets: number;
  /** Se pudo calcular (sin errores de medidas). */
  ok: boolean;
}

/** Calcula un mueble como en la app: medidas reales, piezas con sus cambios, tableros y compras. */
export function analyzeProject(unit: ShelfUnit): ProjectAnalysis {
  const built = resolveUnit(unit);
  const result = computeShelfUnit(built);
  const pieces = applyPieceEdits(result.pieces, unit.pieceEdits).pieces;
  const summary = summarize(built, pieces);
  const shopping = buildShoppingList(built, result, summary);
  const sheets = summary.boards.reduce((s, b) => s + b.pack.sheets.length, 0) + (summary.fondo?.pack.sheets.length ?? 0);
  return { unit, pieces, summary, shopping, sheets, ok: result.pieces.length > 0 };
}

/** Tableros de un material, con las piezas de todos los muebles que lo usan. */
export interface CombinedMaterial extends MaterialPlan {
  /** Clave del ítem de compra (la misma de cada mueble), para precios. */
  key: string;
  /** Tableros que se comprarían sumando cada mueble por separado. */
  separateSheets: number;
  /** Números de mueble (1, 2…) que tienen piezas en este tablero. */
  units: number[];
}

export interface CombinedItem extends ShoppingItem {
  /** Marcado para comprar en al menos uno de los muebles. */
  checked: boolean;
  /** En cuántos de los muebles aparece. */
  units: number;
}

export interface CombinedProject {
  id: string;
  name: string;
  /** Número del mueble en el pedido: prefijo de sus piezas en los tableros ("2B"). */
  index: number;
  sheets: number;
  ok: boolean;
}

export interface CombinedTotals {
  /** Total de lo marcado con precio, comprando todo junto. */
  total: number;
  /** Lo mismo sumando cada mueble por separado. */
  separateTotal: number;
  checked: number;
  missingPrice: number;
  byCategory: Record<ShoppingCategory, number>;
}

export interface CombinedResult {
  projects: CombinedProject[];
  materials: CombinedMaterial[];
  /** Tableros a comprar en total (melamina y fondo). */
  sheets: number;
  separateSheets: number;
  savedSheets: number;
  /** Piezas que no entran en ningún tablero de su material. */
  unplaced: number;
  shopping: CombinedItem[];
  totals: CombinedTotals;
}

const isBoardItem = (key: string) => key.startsWith('placa|') || key.startsWith('placa-melamina|') || key.startsWith('placa-fondo|');
const emptyByCategory = (): Record<ShoppingCategory, number> => ({ placas: 0, herrajes: 0, fijaciones: 0, insumos: 0, herramientas: 0 });

export function combineProjects(projects: ShelfUnit[], priceList: PriceList): CombinedResult {
  const analyses = projects.map(analyzeProject);
  const usable = analyses.map((a, i) => ({ a, index: i + 1 })).filter(({ a }) => a.ok);

  // --- Tableros: agrupa los planes de corte de cada mueble por clave de compra ---
  interface Group {
    key: string;
    kind: 'melamina' | 'fondo';
    plan: MaterialPlan;
    items: PackItem[];
    pieces: Piece[];
    separateSheets: number;
    kerf: number;
    trim: number;
    units: Set<number>;
    edgeMeters: number;
  }
  const groups = new Map<string, Group>();
  for (const { a, index } of usable) {
    const plans = [...a.summary.boards, ...(a.summary.fondo ? [a.summary.fondo] : [])];
    for (const plan of plans) {
      const key = plan.kind === 'melamina' ? boardKey(plan.material) : backBoardKey(plan.material);
      let g = groups.get(key);
      if (!g) {
        g = { key, kind: plan.kind, plan, items: [], pieces: [], separateSheets: 0, kerf: 0, trim: 0, units: new Set(), edgeMeters: 0 };
        groups.set(key, g);
      }
      g.separateSheets += plan.pack.sheets.length;
      g.kerf = Math.max(g.kerf, plan.material.kerf);
      g.trim = Math.max(g.trim, plan.material.trim);
      g.edgeMeters += plan.edgeMeters;
      for (const p of plan.pieces) {
        if (p.qty <= 0) continue;
        // Código único en el pedido: número de mueble + letra de su despiece ("2B").
        const ref = `${index}${p.code}`;
        g.pieces.push({ ...p, code: ref, label: pieceLabel(p) });
        g.units.add(index);
        const size = cutSize(p, plan.material);
        for (let k = 0; k < p.qty; k++) g.items.push({ ref, w: size.length, h: size.width, canRotate: p.canRotate });
      }
    }
  }

  const materials: CombinedMaterial[] = [...groups.values()].map((g) => {
    const m = g.plan.material;
    const L = g.kind === 'melamina' ? m.boardLength : m.backBoardLength;
    const W = g.kind === 'melamina' ? m.boardWidth : m.backBoardWidth;
    const pack = packPieces(g.items, { boardLength: L, boardWidth: W, kerf: g.kerf, trim: g.trim });
    const area = g.pieces.reduce((s, p) => s + p.length * p.width * p.qty, 0) / 1e6;
    return {
      key: g.key,
      label: g.kind === 'melamina' ? boardLabel(m) : backLabel(m),
      boardLabel: `${mm(L)} × ${mm(W)} mm`,
      pieces: g.pieces,
      pack,
      area,
      material: { ...m, kerf: g.kerf, trim: g.trim },
      kind: g.kind,
      finish: g.plan.finish,
      edgeMeters: g.edgeMeters,
      edgeToBuy: g.edgeMeters > 0 ? Math.ceil(g.edgeMeters * 1.1) : 0,
      separateSheets: g.separateSheets,
      units: [...g.units].sort((x, y) => x - y),
    };
  });
  // Melamina primero, después los fondos.
  materials.sort((x, y) => (x.kind === y.kind ? 0 : x.kind === 'melamina' ? -1 : 1));

  const sheets = materials.reduce((s, m) => s + m.pack.sheets.length, 0);
  const separateSheets = materials.reduce((s, m) => s + m.separateSheets, 0);

  // --- Lista de compras combinada ---
  const merged = new Map<string, CombinedItem>();
  for (const { a } of usable) {
    for (const it of a.shopping) {
      const checked = isChecked(a.unit, it);
      const prev = merged.get(it.key);
      if (!prev) {
        merged.set(it.key, { ...it, checked, units: 1 });
        continue;
      }
      prev.units += 1;
      prev.checked = prev.checked || checked;
      // Una nota que cambia de un mueble a otro ("3 por unión") confundiría: se saca.
      if (prev.note !== it.note) prev.note = undefined;
      // Las herramientas se compran una vez; lo demás se suma.
      prev.qty = it.category === 'herramientas' ? Math.max(prev.qty, it.qty) : prev.qty + it.qty;
    }
  }
  // Tableros, corte y tapacanto salen del pedido junto, no de la suma.
  const edgeByKey = new Map<string, number>();
  for (const { a } of usable) {
    for (const plan of a.summary.boards) {
      const k = edgeKey(plan.material);
      edgeByKey.set(k, (edgeByKey.get(k) ?? 0) + plan.edgeMeters);
    }
  }
  for (const item of merged.values()) {
    if (isBoardItem(item.key)) {
      const mat = materials.find((m) => m.key === item.key);
      if (mat) {
        item.qty = mat.pack.sheets.length;
        item.note = tr(
          `${mat.boardLabel} · aprovechamiento ${Math.round(mat.pack.efficiency * 100)} %`,
          `${mat.boardLabel} · ${Math.round(mat.pack.efficiency * 100)} % yield`,
        );
        // El mismo tablero puede ser exterior en un mueble e interior en otro.
        item.name = item.name.replace(/ \((exterior|interior)\)$/, '');
      }
    } else if (item.key === CUT_KEY) {
      item.qty = sheets;
    } else if (edgeByKey.has(item.key)) {
      const meters = edgeByKey.get(item.key)!;
      item.qty = Math.ceil(meters * 1.1);
      const raw = materials.some((m) => m.kind === 'melamina' && edgeKey(m.material) === item.key && isRawBoard(m.material));
      if (!raw) item.note = tr(`${num(meters, 1)} m justos + 10 % para recortes`, `${num(meters, 1)} m exact + 10 % for offcuts`);
    } else if (item.key === 'pegado-tapacanto') {
      item.qty = Math.ceil([...edgeByKey.values()].reduce((s, v) => s + v, 0));
    }
  }
  const order = new Map(CATEGORIES.map((c, i) => [c.key, i]));
  const shopping = [...merged.values()]
    .filter((it) => it.qty > 0)
    .sort((x, y) => (order.get(x.category) ?? 0) - (order.get(y.category) ?? 0));

  // --- Totales ---
  const byCategory = emptyByCategory();
  let checked = 0;
  let missingPrice = 0;
  for (const it of shopping) {
    if (!it.checked) continue;
    checked += 1;
    const price = priceList[it.key];
    if (price > 0) byCategory[it.category] += price * it.qty;
    else missingPrice += 1;
  }
  const total = Object.values(byCategory).reduce((s, v) => s + v, 0);
  const separateTotal = usable.reduce((s, { a }) => s + shoppingTotals(a.unit, a.shopping, priceList).total, 0);

  return {
    projects: analyses.map((a, i) => ({ id: a.unit.id, name: a.unit.name, index: i + 1, sheets: a.sheets, ok: a.ok })),
    materials,
    sheets,
    separateSheets,
    savedSheets: Math.max(0, separateSheets - sheets),
    unplaced: materials.reduce((s, m) => s + m.pack.unplaced.length, 0),
    shopping,
    totals: { total, separateTotal, checked, missingPrice, byCategory },
  };
}

/** Texto para WhatsApp: tableros, la lista de lo marcado y el total. */
export function combinedText(r: CombinedResult, priceList: PriceList): string {
  const names = r.projects.filter((p) => p.ok).map((p) => p.name);
  const lines = [tr(`*Pedido combinado: ${names.join(', ')}*`, `*Combined order: ${names.join(', ')}*`)];
  lines.push('', tr('_Tableros_', '_Boards_'));
  for (const m of r.materials) {
    const n = m.pack.sheets.length;
    const before = m.separateSheets > n ? tr(` (por separado serían ${m.separateSheets})`, ` (${m.separateSheets} if bought separately)`) : '';
    lines.push(`• ${formatQty(n, 'placa')} · ${m.label} · ${m.boardLabel}${before}`);
  }
  lines.push(
    tr(
      'En los tableros cada pieza lleva el número del mueble y su letra del despiece (por ejemplo 2B).',
      'On the boards each piece shows the unit number and its cut list letter (for example 2B).',
    ),
  );
  lines.push('', ...r.projects.filter((p) => p.ok).map((p) => `${p.index} = ${p.name}`));
  for (const cat of CATEGORIES) {
    const list = r.shopping.filter((it) => it.category === cat.key && it.checked);
    if (!list.length) continue;
    lines.push('', `_${cat.label}_`);
    for (const it of list) {
      const price = priceList[it.key];
      lines.push(`• ${formatQty(it.qty, it.unit)} · ${it.name}${price > 0 ? ` (${money(price * it.qty)})` : ''}`);
    }
  }
  if (r.totals.total > 0) {
    const missing = r.totals.missingPrice;
    lines.push(
      '',
      tr(
        `Total estimado: ${money(r.totals.total)}${missing ? ` (faltan precios de ${missing} ${missing === 1 ? 'ítem' : 'ítems'})` : ''}`,
        `Estimated total: ${money(r.totals.total)}${missing ? ` (${missing} ${missing === 1 ? 'item' : 'items'} without a price)` : ''}`,
      ),
    );
  }
  return lines.join('\n');
}

/** CSV de la lista combinada (solo lo marcado). */
export function combinedCsv(r: CombinedResult, priceList: PriceList): string {
  const en = getLang() === 'en';
  const sep = en ? ',' : ';';
  const header = en ? ['Category', 'Item', 'Quantity', 'Unit', 'Price', 'Subtotal', 'Note'] : ['Rubro', 'Ítem', 'Cantidad', 'Unidad', 'Precio', 'Subtotal', 'Nota'];
  const cell = (v: string) => (/[";,\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const fmt = (v: number) => (en ? String(v) : String(v).replace('.', ','));
  const rows = r.shopping
    .filter((it) => it.checked)
    .map((it) => {
      const price = priceList[it.key] > 0 ? priceList[it.key] : 0;
      const cat = CATEGORIES.find((c) => c.key === it.category)?.label ?? it.category;
      return [cat, it.name, fmt(it.qty), unitLabel(it.unit), price ? fmt(price) : '', price ? fmt(Math.round(price * it.qty * 100) / 100) : '', it.note ?? ''];
    });
  return [header, ...rows].map((row) => row.map(cell).join(sep)).join('\n');
}
