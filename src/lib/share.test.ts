import { afterEach, describe, expect, it, vi } from 'vitest';
import { PRESETS, createFromPreset } from './defaults';
import { decodeUnit, encodeUnit } from './share';
import { computeShelfUnit } from './shelf';

const preset = (key: string) => createFromPreset(PRESETS.find((p) => p.key === key)!);

afterEach(() => vi.unstubAllGlobals());

describe('compartir por enlace', () => {
  it('ida y vuelta: el mueble decodificado da el mismo despiece', async () => {
    for (const key of ['placard-corredizo', 'escritorio-gabinete', 'comoda', 'biblioteca-empotrada']) {
      const unit = preset(key);
      unit.name = `Mío: ${key} ñandú 🪚`;
      unit.shopping = { algo: true };
      unit.progress = { 'a-base': true };
      const code = await encodeUnit(unit);
      expect(code[0]).toBe('z');
      expect(code).toMatch(/^z[A-Za-z0-9_-]+$/);
      const back = await decodeUnit(code);
      expect(back.name).toBe(unit.name);
      expect(back.id).not.toBe(unit.id);
      // Las compras marcadas y el progreso no viajan.
      expect(back.shopping).toEqual({});
      expect(back.progress).toEqual({});
      expect(computeShelfUnit(back).pieces).toEqual(computeShelfUnit(unit).pieces);
    }
  });

  it('comprimido es bastante más corto que sin comprimir', async () => {
    const unit = preset('placard-corredizo');
    const z = await encodeUnit(unit);
    const j = await encodeUnit(unit, { compress: false });
    expect(j[0]).toBe('j');
    expect(z.length).toBeLessThan(j.length * 0.6);
    expect(z.length).toBeLessThan(3000);
  });

  it('sin CompressionStream usa el formato sin comprimir, y se lee igual', async () => {
    const unit = preset('mesa-noche');
    vi.stubGlobal('CompressionStream', undefined);
    const code = await encodeUnit(unit);
    expect(code[0]).toBe('j');
    vi.unstubAllGlobals();
    const back = await decodeUnit(code);
    expect(computeShelfUnit(back).pieces).toEqual(computeShelfUnit(unit).pieces);
  });

  it('rechaza códigos que no son un mueble', async () => {
    const bad = ['', 'x', 'qabc', 'j***', 'jbm8', 'zAAAA', 'j' + btoa('{"width":1}').replace(/=+$/, ''), 'j' + btoa('[1,2,3]')];
    for (const code of bad) await expect(decodeUnit(code), code).rejects.toThrow();
  });

  it('completa los campos que falten (enlaces de versiones viejas)', async () => {
    const unit = preset('biblioteca');
    const { drawers: _d, modesty: _m, ...old } = unit;
    const code = 'j' + btoa(JSON.stringify(old)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const back = await decodeUnit(code);
    expect(back.drawers).toBeDefined();
    expect(back.modesty).toBeDefined();
  });
});
