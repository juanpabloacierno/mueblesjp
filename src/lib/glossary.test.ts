import { afterEach, describe, expect, it } from 'vitest';
import { ART_KEYS } from '../components/GlossaryArt';
import { GLOSSARY_KEYS, glossary, glossaryEntry, glossarySources, isGlossaryKey, searchGlossary } from './glossary';
import { setLang } from './i18n';

/** Palabras sueltas (sirve también con acentos, donde \b no funciona). */
const words = (list: string) => new RegExp(`(?<!\\p{L})(${list})(?!\\p{L})`, 'iu');
const VOSEO = words(
  'necesitás|tenés|podés|querés|sabés|usás|fijate|asegurate|acordate|medí|cortá|armá|poné|hacé|tené|elegí|corregí|probá|cerrá|colgá|usá|marcá|pegá|atornillá|clavá|colocá|apoyá|perforá|revisá|agregá|sacá|dejá|tildá|anotá|comprá|pedí|seguí|empezá|ponelo|dejalo|apretá|medilo',
);
const REGIONAL = words('placas?|placard|placares|barral(es)?|fibrofácil|tarugos?|mechas?|agujereadora|tild\\p{L}*|acá|valijas?|prolij\\p{L}*');
const SPANISH = words('el|los|las|del|para|con|que|por|una|y|en|de|puerta|estante|tablero|cajón|tornillos?');

afterEach(() => setLang('es'));

describe('glosario', () => {
  it('cada término tiene su dibujo y no sobra ninguno', () => {
    expect([...ART_KEYS].sort()).toEqual([...GLOSSARY_KEYS].sort());
  });

  it('textos completos en los dos idiomas, sin voseo ni regionalismos, y el inglés sin español', () => {
    const sources = glossarySources();
    for (const key of GLOSSARY_KEYS) {
      for (const field of ['term', 'short', 'long'] as const) {
        const [es, en] = sources[key][field];
        expect(es.trim(), `${key}.${field} es`).not.toBe('');
        expect(en.trim(), `${key}.${field} en`).not.toBe('');
        expect(es, `${key}.${field}`).not.toMatch(VOSEO);
        expect(es, `${key}.${field}`).not.toMatch(REGIONAL);
        expect(en, `${key}.${field}`).not.toMatch(SPANISH);
      }
      // La definición corta entra en la tarjeta del "?".
      expect(sources[key].short[0].length, key).toBeLessThan(170);
    }
  });

  it('sigue el idioma activo', () => {
    expect(glossaryEntry('zocalo').term).toBe('Zócalo');
    setLang('en');
    expect(glossaryEntry('zocalo').term).toBe('Plinth');
    expect(glossary()).toHaveLength(GLOSSARY_KEYS.length);
  });

  it('busca sin tildes ni mayúsculas, en el término y en las explicaciones', () => {
    expect(searchGlossary('ZOCALO').map((e) => e.key)).toContain('zocalo');
    expect(searchGlossary('cazoleta').map((e) => e.key)).toContain('bisagra');
    expect(searchGlossary('escritorio rodillas').map((e) => e.key)).toContain('faldon');
    expect(searchGlossary('  ')).toHaveLength(GLOSSARY_KEYS.length);
    expect(searchGlossary('xyzxyz')).toEqual([]);
    expect(isGlossaryKey('techo')).toBe(true);
    expect(isGlossaryKey('nada')).toBe(false);
  });
});
