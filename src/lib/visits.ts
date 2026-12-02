import { getLang } from './i18n';

/**
 * Registro anónimo de visitas en una planilla de Google (ver google-sheets/LEEME.md).
 * Se manda una fila por sesión: un código de visitante al azar guardado en el navegador,
 * el número de visita, idioma, dispositivo, navegador, pantalla, zona horaria y de qué
 * sitio viene. No se guardan IP, nombres ni correos.
 */

const VISITS_URL = import.meta.env.VITE_VISITAS_URL;
const VISITOR_KEY = 'mueblesjp:visitante';
const COUNT_KEY = 'mueblesjp:visitas';
const SESSION_KEY = 'mueblesjp:visita-enviada';

export type Device = 'móvil' | 'tableta' | 'escritorio';

export interface VisitData {
  visitor: string;
  visit: number;
  lang: string;
  browserLang: string;
  device: Device;
  browser: string;
  os: string;
  screen: string;
  timeZone: string;
  referrer: string;
  page: string;
}

/** Hay una planilla configurada para esta publicación. */
export const visitsEnabled = Boolean(VISITS_URL) && !__SINGLE_FILE__;

/** Navegador, sistema y tipo de dispositivo a partir del user agent (sin versiones). */
export function describeAgent(ua: string, touchMac = false): { browser: string; os: string; device: Device } {
  const browser = /Edg(e|A|iOS)?\//.test(ua)
    ? 'Edge'
    : /OPR\/|Opera/.test(ua)
      ? 'Opera'
      : /SamsungBrowser\//.test(ua)
        ? 'Samsung Internet'
        : /Firefox\/|FxiOS\//.test(ua)
          ? 'Firefox'
          : /Chrome\/|CriOS\//.test(ua)
            ? 'Chrome'
            : /Safari\//.test(ua)
              ? 'Safari'
              : 'Otro';
  const ipad = /iPad/.test(ua) || (touchMac && /Macintosh/.test(ua));
  const os = ipad
    ? 'iPadOS'
    : /iPhone|iPod/.test(ua)
      ? 'iOS'
      : /Android/.test(ua)
        ? 'Android'
        : /Windows/.test(ua)
          ? 'Windows'
          : /CrOS/.test(ua)
            ? 'ChromeOS'
            : /Mac OS X|Macintosh/.test(ua)
              ? 'macOS'
              : /Linux/.test(ua)
                ? 'Linux'
                : 'Otro';
  const device: Device = ipad || /Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'tableta' : /Mobi|iPhone|iPod/.test(ua) ? 'móvil' : 'escritorio';
  return { browser, os, device };
}

/** Solo el dominio de la página de donde viene, y nada si viene del mismo sitio. */
export function referrerHost(referrer: string, ownHost: string): string {
  if (!referrer) return '';
  try {
    const host = new URL(referrer).hostname;
    return host === ownHost ? '' : host;
  } catch {
    return '';
  }
}

export function buildVisit(env: {
  visitor: string;
  visit: number;
  ua: string;
  touchMac: boolean;
  browserLang: string;
  width: number;
  height: number;
  timeZone: string;
  referrer: string;
  host: string;
  path: string;
}): VisitData {
  return {
    visitor: env.visitor,
    visit: env.visit,
    lang: getLang(),
    browserLang: env.browserLang,
    ...describeAgent(env.ua, env.touchMac),
    screen: `${Math.round(env.width)} × ${Math.round(env.height)}`,
    timeZone: env.timeZone,
    referrer: referrerHost(env.referrer, env.host),
    page: env.path,
  };
}

/** Código de visitante al azar (no identifica a nadie) y cuántas veces entró desde este navegador. */
function visitorAndCount(): { visitor: string; visit: number } {
  try {
    let visitor = localStorage.getItem(VISITOR_KEY);
    if (!visitor) {
      const rnd = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(16).slice(2);
      visitor = `v-${rnd.replace(/-/g, '').slice(0, 10)}`;
      localStorage.setItem(VISITOR_KEY, visitor);
    }
    const visit = (Number(localStorage.getItem(COUNT_KEY)) || 0) + 1;
    localStorage.setItem(COUNT_KEY, String(visit));
    return { visitor, visit };
  } catch {
    // Sin almacenamiento (modo privado): visitante sin código.
    return { visitor: 'sin-código', visit: 0 };
  }
}

/** Anota la visita una vez por sesión. No hace nada sin planilla, en local o con "No rastrear". */
export function registerVisit(): void {
  if (!visitsEnabled || typeof window === 'undefined') return;
  const host = location.hostname;
  if (!host || host === 'localhost' || host === '127.0.0.1' || host === '[::1]') return;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.doNotTrack === '1' || nav.globalPrivacyControl) return;
  try {
    if (sessionStorage.getItem(SESSION_KEY)) return;
    sessionStorage.setItem(SESSION_KEY, '1');
  } catch {
    // Sin sessionStorage se anota igual (puede repetirse al recargar).
  }
  const data = buildVisit({
    ...visitorAndCount(),
    ua: navigator.userAgent,
    touchMac: navigator.maxTouchPoints > 1,
    browserLang: navigator.language ?? '',
    width: screen.width,
    height: screen.height,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? '',
    referrer: document.referrer,
    host,
    path: location.pathname,
  });
  try {
    // Texto plano y no-cors: Apps Script no responde con CORS, y así no hay consulta previa.
    void fetch(VISITS_URL!, {
      method: 'POST',
      mode: 'no-cors',
      keepalive: true,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(data),
    }).catch(() => undefined);
  } catch {
    // Si falla, la app sigue igual.
  }
}
