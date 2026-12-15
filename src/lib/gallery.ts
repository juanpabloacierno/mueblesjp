import { locale, tr } from './i18n';
import type { ShelfUnit } from './types';

/** Medidas que se editan al crear un mueble desde un modelo. */
export interface PresetSize {
  width: number;
  height: number;
  depth: number;
}

/** Texto sin tildes ni mayúsculas, para buscar ("clóset" = "closet"). */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/** Todas las palabras de la búsqueda aparecen en alguno de los textos. */
export function matchesSearch(query: string, ...texts: string[]): boolean {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalizeText(texts.join(' '));
  return words.every((w) => haystack.includes(w));
}

/**
 * Las medidas que el usuario ve y edita: en un empotrado, las del hueco de la pared;
 * si no, las del mueble.
 */
export function presetSize(unit: ShelfUnit): PresetSize {
  if (unit.niche.enabled) return { width: unit.niche.width, height: unit.niche.height, depth: unit.niche.depth };
  return { width: unit.width, height: unit.height, depth: unit.depth };
}

/**
 * Aplica medidas a un mueble recién creado. En un empotrado cambian las del hueco (y las del
 * mueble, que salen del hueco menos las holguras); si no, las del mueble.
 */
export function applyPresetSize(unit: ShelfUnit, size: PresetSize): ShelfUnit {
  const w = Math.round(size.width);
  const h = Math.round(size.height);
  const d = Math.round(size.depth);
  if (unit.niche.enabled) {
    const n = unit.niche;
    return {
      ...unit,
      niche: { ...n, width: w, height: h, depth: d },
      width: w - 2 * n.sideGap,
      height: h - n.topGap,
      depth: d - n.backGap,
    };
  }
  return { ...unit, width: w, height: h, depth: d };
}

/** "hace 3 días", "ayer", "3 days ago"… en el idioma activo. */
export function relativeTime(timestamp: number, now: number = Date.now()): string {
  const seconds = Math.round((timestamp - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 45) return tr('hace un momento', 'just now');
  const fmt = new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' });
  // Unidad más grande que entra al menos una vez.
  const [unit, size]: [Intl.RelativeTimeFormatUnit, number] =
    abs < 3600
      ? ['minute', 60]
      : abs < 86400
        ? ['hour', 3600]
        : abs < 604800
          ? ['day', 86400]
          : abs < 2629800
            ? ['week', 604800]
            : abs < 31557600
              ? ['month', 2629800]
              : ['year', 31557600];
  return fmt.format(Math.round(seconds / size), unit);
}

/** Medidas en cm para mostrar en tarjetas ("80 × 180 × 30 cm"). */
export function sizeLabelCm(size: PresetSize): string {
  const cm = (v: number) => {
    const c = Math.round(v / 10 * 10) / 10;
    return Number.isInteger(c) ? String(c) : c.toLocaleString(locale(), { maximumFractionDigits: 1 });
  };
  return `${cm(size.width)} × ${cm(size.height)} × ${cm(size.depth)} cm`;
}

/** Tipo de mueble para mostrar: clóset, escritorio o mueble. */
export function kindLabel(unit: ShelfUnit): string {
  if (unit.kind === 'placard') return tr('Clóset', 'Wardrobe');
  if (unit.columns.some((c) => c.knee)) return tr('Escritorio', 'Desk');
  return tr('Mueble', 'Unit');
}
