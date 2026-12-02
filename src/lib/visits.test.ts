import { describe, expect, it } from 'vitest';
import { buildVisit, describeAgent, referrerHost } from './visits';

const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36',
  androidTablet: 'Mozilla/5.0 (Linux; Android 13; SM-X200) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  windowsEdge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 Edg/126.0',
  macSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
  linuxFirefox: 'Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0',
};

describe('registro de visitas', () => {
  it('reconoce dispositivo, sistema y navegador', () => {
    expect(describeAgent(UA.iphone)).toEqual({ browser: 'Safari', os: 'iOS', device: 'móvil' });
    expect(describeAgent(UA.android)).toEqual({ browser: 'Chrome', os: 'Android', device: 'móvil' });
    expect(describeAgent(UA.androidTablet)).toEqual({ browser: 'Chrome', os: 'Android', device: 'tableta' });
    expect(describeAgent(UA.windowsEdge)).toEqual({ browser: 'Edge', os: 'Windows', device: 'escritorio' });
    expect(describeAgent(UA.macSafari)).toEqual({ browser: 'Safari', os: 'macOS', device: 'escritorio' });
    // Un iPad moderno se presenta como Mac, pero tiene pantalla táctil.
    expect(describeAgent(UA.macSafari, true)).toEqual({ browser: 'Safari', os: 'iPadOS', device: 'tableta' });
    expect(describeAgent(UA.linuxFirefox)).toEqual({ browser: 'Firefox', os: 'Linux', device: 'escritorio' });
  });

  it('guarda solo el dominio de donde viene, y nada si es el mismo sitio', () => {
    expect(referrerHost('https://www.google.com/search?q=melamina', 'juanpabloacierno.github.io')).toBe('www.google.com');
    expect(referrerHost('https://juanpabloacierno.github.io/mueblesjp/', 'juanpabloacierno.github.io')).toBe('');
    expect(referrerHost('', 'x')).toBe('');
    expect(referrerHost('no es una url', 'x')).toBe('');
  });

  it('arma la fila sin datos personales', () => {
    const v = buildVisit({
      visitor: 'v-abc',
      visit: 2,
      ua: UA.android,
      touchMac: false,
      browserLang: 'es-AR',
      width: 412,
      height: 915,
      timeZone: 'America/Argentina/Buenos_Aires',
      referrer: 'https://l.instagram.com/?u=x',
      host: 'juanpabloacierno.github.io',
      path: '/mueblesjp/',
    });
    expect(v).toEqual({
      visitor: 'v-abc',
      visit: 2,
      lang: 'es',
      browserLang: 'es-AR',
      device: 'móvil',
      browser: 'Chrome',
      os: 'Android',
      screen: '412 × 915',
      timeZone: 'America/Argentina/Buenos_Aires',
      referrer: 'l.instagram.com',
      page: '/mueblesjp/',
    });
  });
});
