import { mm } from './format';
import { tr } from './i18n';
import type { LegModel } from './types';

/**
 * Patas regulables para la base del mueble. El alto total del mueble las incluye: la caja
 * queda elevada sobre ellas. Rangos de referencia de lo que se consigue en ferreterías y
 * casas de herrajes (confírmalos con tu proveedor).
 */
export interface LegType {
  key: LegModel;
  /** Alto mínimo y máximo al que se regula (del suelo a la base del mueble). `null` en "Otra". */
  min: number | null;
  max: number | null;
  /** Alto sugerido: el mínimo más un margen para nivelar. */
  suggested: number;
  /** Diámetro aproximado, para dibujarla. */
  diameter: number;
  /** Cómo se fija: atornillada al piso con su base, o enroscada en una tuerca de inserción. */
  fixing: 'base' | 'rosca';
}

export const LEG_TYPES: LegType[] = [
  { key: 'nivelador', min: 15, max: 30, suggested: 20, diameter: 28, fixing: 'rosca' },
  { key: 'plastica-100', min: 100, max: 130, suggested: 110, diameter: 40, fixing: 'base' },
  { key: 'plastica-150', min: 150, max: 180, suggested: 160, diameter: 40, fixing: 'base' },
  { key: 'metalica-100', min: 100, max: 115, suggested: 105, diameter: 32, fixing: 'base' },
  { key: 'otra', min: null, max: null, suggested: 100, diameter: 40, fixing: 'base' },
];

export function legType(model: LegModel): LegType {
  return LEG_TYPES.find((l) => l.key === model) ?? LEG_TYPES[LEG_TYPES.length - 1];
}

/** Nombre del tipo de pata, en el idioma activo. */
export function legLabel(model: LegModel): string {
  switch (model) {
    case 'nivelador':
      return tr('Niveladores (regatones regulables M8)', 'Levelers (adjustable M8 glides)');
    case 'plastica-100':
      return tr('Pata plástica regulable de 100 mm', '100 mm adjustable plastic leg');
    case 'plastica-150':
      return tr('Pata plástica regulable de 150 mm', '150 mm adjustable plastic leg');
    case 'metalica-100':
      return tr('Pata metálica regulable de 100 mm', '100 mm adjustable metal leg');
    case 'otra':
      return tr('Otra pata regulable', 'Other adjustable leg');
  }
}

/** "regula de 100 a 130 mm", o vacío si no se conoce el rango. */
export function legRange(model: LegModel): string {
  const l = legType(model);
  if (l.min === null || l.max === null) return '';
  return tr(`regula de ${mm(l.min)} a ${mm(l.max)} mm`, `adjusts from ${mm(l.min)} to ${mm(l.max)} mm`);
}

/** Distancia del centro de cada pata a los costados y al fondo; al frente va un poco más adentro. */
export const LEG_SIDE_INSET = 50;
export const LEG_FRONT_INSET = 60;
/** Separación máxima entre patas de una misma fila. */
export const LEG_MAX_SPACING = 700;

/** Patas por fila para un tramo de base de este ancho (de cara exterior a cara exterior). */
export function legsPerRow(width: number): number {
  return Math.max(2, Math.ceil((width - 2 * LEG_SIDE_INSET) / LEG_MAX_SPACING) + 1);
}
