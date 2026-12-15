// Plugin de Vite para la app instalable y sin conexión (solo build normal). Ver vite.config.ts.
// Está en .mjs para usar módulos de Node sin sumar @types/node al proyecto.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Archivos de public/ (rutas relativas, con / en todos los sistemas). */
function publicFiles(dir) {
  const out = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else out.push(relative(dir, p).split('\\').join('/'));
    }
  };
  walk(dir);
  return out.sort();
}

/**
 * Enlaza el manifiesto y los íconos en index.html y genera sw.js (desde pwa/sw.template.js) con
 * la lista de archivos de esta publicación y una versión que cambia cuando cambia cualquier archivo.
 */
export function pwa() {
  return {
    name: 'mueblesjp-pwa',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml() {
      return [
        { tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: './icons/apple-touch-icon.png' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'mobile-web-app-capable', content: 'yes' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'apple-mobile-web-app-title', content: 'MueblesJP' }, injectTo: 'head' },
      ];
    },
    generateBundle(_options, bundle) {
      const built = Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'sw.js');
      const statics = publicFiles('public').filter((f) => f !== 'sw.js');
      const hash = createHash('sha256');
      for (const f of [...built].sort()) {
        const item = bundle[f];
        hash.update(f);
        hash.update(item.type === 'chunk' ? item.code : item.source);
      }
      for (const f of statics) hash.update(f).update(readFileSync(join('public', f)));
      const version = hash.digest('hex').slice(0, 12);
      const precache = ['./', ...built, ...statics];
      const template = readFileSync('pwa/sw.template.js', 'utf8');
      const versionLine = "const VERSION = '__VERSION__';";
      const precacheLine = 'const PRECACHE = __PRECACHE__;';
      if (!template.includes(versionLine) || !template.includes(precacheLine)) {
        throw new Error('pwa/sw.template.js: faltan las líneas de VERSION o PRECACHE');
      }
      const source = template
        .replace(versionLine, `const VERSION = ${JSON.stringify(version)};`)
        .replace(precacheLine, `const PRECACHE = ${JSON.stringify(precache, null, 2)};`);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}
