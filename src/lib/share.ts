import { normalizeUnit } from './defaults';
import { newId } from './format';
import type { ShelfUnit } from './types';

/**
 * Compartir un mueble por enlace: el diseño va comprimido en el `#m=…` de la URL, así no pasa
 * por ningún servidor. Al abrir el enlace, la app lo agrega como un mueble nuevo.
 *
 * Formato: una letra de versión y el contenido en base64url.
 *   z… = JSON comprimido con deflate-raw (CompressionStream)
 *   j… = JSON sin comprimir (navegadores sin CompressionStream)
 */

const HASH_KEY = 'm';
/** Más largo que esto no es un enlace de la app (y evita trabajar con basura enorme). */
const MAX_CODE = 200_000;

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) throw new Error('base64url inválido');
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const canCompress = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

async function pipeBytes(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/** Lo que viaja en el enlace: el diseño, sin id, compras marcadas ni progreso de armado. */
function payload(unit: ShelfUnit) {
  const { id: _id, shopping: _shopping, progress: _progress, updatedAt: _updated, ...design } = unit;
  return design;
}

/** Código del mueble para poner en un enlace. `compress: false` fuerza el formato sin comprimir. */
export async function encodeUnit(unit: ShelfUnit, opts: { compress?: boolean } = {}): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(payload(unit)));
  if (opts.compress !== false && canCompress()) {
    return 'z' + toBase64Url(await pipeBytes(bytes, new CompressionStream('deflate-raw')));
  }
  return 'j' + toBase64Url(bytes);
}

/** Lee un código de enlace. Lanza un error si no es un mueble válido. */
export async function decodeUnit(code: string): Promise<ShelfUnit> {
  const text = code.trim();
  if (text.length < 2 || text.length > MAX_CODE) throw new Error('código inválido');
  const kind = text[0];
  let bytes = fromBase64Url(text.slice(1));
  if (kind === 'z') {
    if (!canCompress()) throw new Error('este navegador no puede leer enlaces comprimidos');
    bytes = await pipeBytes(bytes, new DecompressionStream('deflate-raw'));
  } else if (kind !== 'j') {
    throw new Error('versión desconocida');
  }
  const data = JSON.parse(new TextDecoder().decode(bytes)) as Partial<ShelfUnit> | null;
  const isSize = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0;
  if (!data || typeof data !== 'object' || !isSize(data.width) || !isSize(data.height) || !isSize(data.depth) || !Array.isArray(data.columns) || data.columns.length === 0) {
    throw new Error('no es un mueble');
  }
  const { id: _id, shopping: _s, progress: _p, ...design } = data;
  return { ...normalizeUnit(design), id: newId(), shopping: {}, progress: {}, updatedAt: Date.now() };
}

/** Enlace a esta misma página con el mueble adentro. */
export async function shareLink(unit: ShelfUnit): Promise<string> {
  return `${location.origin}${location.pathname}#${HASH_KEY}=${await encodeUnit(unit)}`;
}

/** Si la página se abrió con un mueble en el enlace, lo devuelve y limpia la URL. */
export async function readSharedHash(): Promise<ShelfUnit | null> {
  if (typeof location === 'undefined') return null;
  const params = new URLSearchParams(location.hash.replace(/^#/, ''));
  const code = params.get(HASH_KEY);
  if (!code) return null;
  // La URL queda limpia aunque el código no sirva: así no se vuelve a intentar al recargar.
  try {
    history.replaceState(history.state, '', location.pathname + location.search);
  } catch {
    // Sin History API (muy raro): queda el hash, no pasa nada.
  }
  try {
    return await decodeUnit(code);
  } catch {
    return null;
  }
}
