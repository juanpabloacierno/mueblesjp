import { afterEach, describe, expect, it } from 'vitest';
import { PRESETS, createFromPreset } from './defaults';
import { applyPresetSize, kindLabel, matchesSearch, normalizeText, presetSize, relativeTime, sizeLabelCm } from './gallery';
import { setLang } from './i18n';
import { resolveUnit } from './resolve';

const preset = (key: string) => createFromPreset(PRESETS.find((p) => p.key === key)!);

afterEach(() => setLang('es'));

describe('galería de modelos', () => {
  it('busca sin tildes ni mayúsculas, con todas las palabras', () => {
    expect(normalizeText('  Clóset CON Corredizas ')).toBe('closet con corredizas');
    expect(matchesSearch('closet', 'Clóset con corredizas')).toBe(true);
    expect(matchesSearch('cajones escritorio', 'Escritorio con cajonera', '3 cajones a la derecha')).toBe(true);
    expect(matchesSearch('cajones zapatero', 'Escritorio con cajonera', '3 cajones')).toBe(false);
    expect(matchesSearch('   ', 'lo que sea')).toBe(true);
  });

  it('aplica medidas al mueble o al hueco de un empotrado', () => {
    const lib = preset('biblioteca');
    expect(presetSize(lib)).toEqual({ width: 800, height: 1800, depth: 300 });
    const bigger = applyPresetSize(lib, { width: 900, height: 2000, depth: 350 });
    expect([bigger.width, bigger.height, bigger.depth]).toEqual([900, 2000, 350]);
    expect(lib.width).toBe(800); // no cambia el original

    const closet = preset('placard-corredizo');
    expect(closet.niche.enabled).toBe(true);
    expect(presetSize(closet)).toEqual({ width: 1800, height: 2400, depth: 600 });
    const resized = applyPresetSize(closet, { width: 2000, height: 2500, depth: 620 });
    expect(resized.niche).toMatchObject({ width: 2000, height: 2500, depth: 620 });
    // El mueble queda igual que lo calcula resolveUnit con las holguras.
    const r = resolveUnit(resized);
    expect([resized.width, resized.height, resized.depth]).toEqual([r.width, r.height, r.depth]);
  });

  it('muestra fechas relativas en el idioma activo', () => {
    const now = Date.UTC(2026, 11, 15, 12);
    expect(relativeTime(now - 10_000, now)).toBe('hace un momento');
    expect(relativeTime(now - 5 * 60_000, now)).toBe('hace 5 minutos');
    expect(relativeTime(now - 3 * 86_400_000, now)).toBe('hace 3 días');
    setLang('en');
    expect(relativeTime(now - 3 * 86_400_000, now)).toBe('3 days ago');
    expect(relativeTime(now - 2 * 3_600_000, now)).toBe('2 hours ago');
  });

  it('etiquetas de medidas y tipo', () => {
    expect(sizeLabelCm({ width: 800, height: 1800, depth: 300 })).toBe('80 × 180 × 30 cm');
    expect(sizeLabelCm({ width: 805, height: 1800, depth: 300 })).toBe('80,5 × 180 × 30 cm');
    expect(kindLabel(preset('placard-batiente'))).toBe('Clóset');
    expect(kindLabel(preset('escritorio-cajonera'))).toBe('Escritorio');
    expect(kindLabel(preset('biblioteca'))).toBe('Mueble');
  });
});
