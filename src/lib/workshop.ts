import type { AssemblyPlan } from './assembly';
import type { Piece } from './types';

/**
 * Ayudas del modo taller: progreso de cortes y de armado, y navegación paso a paso.
 * La página 0 del armado es "Antes de armar" (si hay pasos previos); después, un paso por página.
 */

/** Clave de progreso de un corte: no depende de la letra (que cambia si se agregan piezas). */
export function cutKey(p: Piece): string {
  return `cut:${p.name}|${p.length}x${p.width}x${p.thickness}|${p.finish ?? 'fondo'}`;
}

/** Piezas que se cortan (las que quedaron en 0 a mano no). */
export function cuttable(pieces: Piece[]): Piece[] {
  return pieces.filter((p) => p.qty > 0);
}

export interface Count {
  done: number;
  total: number;
}

/** Renglones del despiece cortados, y cantidad de piezas cortadas (sumando cantidades). */
export function cutProgress(pieces: Piece[], progress: Record<string, boolean>): Count & { doneQty: number; totalQty: number } {
  const list = cuttable(pieces);
  const done = list.filter((p) => progress[cutKey(p)]);
  return {
    done: done.length,
    total: list.length,
    doneQty: done.reduce((s, p) => s + p.qty, 0),
    totalQty: list.reduce((s, p) => s + p.qty, 0),
  };
}

export type CutFilter = 'todo' | 'falta' | 'hecho';

export function filterCuts(pieces: Piece[], progress: Record<string, boolean>, filter: CutFilter): Piece[] {
  const list = cuttable(pieces);
  if (filter === 'todo') return list;
  return list.filter((p) => !!progress[cutKey(p)] === (filter === 'hecho'));
}

/** Todas las claves de armado: pasos previos y pasos con dibujo (las mismas de la pestaña Armado). */
export function assemblyKeys(plan: AssemblyPlan): string[] {
  return [...plan.prep.map((s) => s.key), ...plan.steps.map((s) => s.key)];
}

export function assemblyProgress(plan: AssemblyPlan, progress: Record<string, boolean>): Count {
  const keys = assemblyKeys(plan);
  return { done: keys.filter((k) => progress[k]).length, total: keys.length };
}

/** Páginas del armado: "Antes de armar" (si hay) y un paso por página. */
export type WorkshopPage = { kind: 'prep' } | { kind: 'step'; index: number };

export function workshopPages(plan: AssemblyPlan): WorkshopPage[] {
  return [...(plan.prep.length ? [{ kind: 'prep' as const }] : []), ...plan.steps.map((_, index) => ({ kind: 'step' as const, index }))];
}

/** Claves que marca el botón "Hecho" de una página. */
export function pageKeys(plan: AssemblyPlan, page: WorkshopPage): string[] {
  return page.kind === 'prep' ? plan.prep.map((s) => s.key) : [plan.steps[page.index].key];
}

export function pageDone(plan: AssemblyPlan, page: WorkshopPage, progress: Record<string, boolean>): boolean {
  const keys = pageKeys(plan, page);
  return keys.length > 0 && keys.every((k) => progress[k]);
}

/** Lleva un índice de página al rango válido. */
export function clampPage(index: number, count: number): number {
  if (count <= 0) return 0;
  return Math.min(Math.max(0, Math.round(index)), count - 1);
}

/** Primera página sin terminar (para abrir donde se quedó); si está todo hecho, la última. */
export function firstPendingPage(plan: AssemblyPlan, progress: Record<string, boolean>): number {
  const pages = workshopPages(plan);
  const i = pages.findIndex((p) => !pageDone(plan, p, progress));
  return i === -1 ? Math.max(0, pages.length - 1) : i;
}
