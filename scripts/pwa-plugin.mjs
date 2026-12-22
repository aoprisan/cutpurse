/**
 * Emits `dist/sw.js` from `src/sw.js` with the real precache list (everything
 * vite emitted plus everything in public/) and a version hashed from the
 * content, so neither can be forgotten when shipping a change.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';

/** @returns {import('vite').Plugin} */
export function pwa({ swSrc }) {
  let publicDir = '';
  return {
    name: 'cutpurse-pwa',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir;
    },
    generateBundle(_options, bundle) {
      const emitted = Object.keys(bundle).filter(f => !f.endsWith('.map')).sort();
      const statics = readdirSync(publicDir, { recursive: true, withFileTypes: true })
        .filter(d => d.isFile())
        .map(d => join(d.parentPath, d.name).slice(publicDir.length + 1).split(sep).join('/'))
        .sort();

      const template = readFileSync(swSrc, 'utf8');
      const hash = createHash('sha256').update(template);
      for (const f of emitted) hash.update(bundle[f].type === 'chunk' ? bundle[f].code : bundle[f].source);
      for (const f of statics) hash.update(readFileSync(join(publicDir, f)));

      // './' is index.html; URLs stay relative so any deploy path works.
      const urls = ['./', ...[...emitted, ...statics].filter(f => f !== 'index.html').map(f => './' + f)];
      const source = template
        .replace('__CACHE_VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__PRECACHE__', JSON.stringify(urls, null, 2));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}
