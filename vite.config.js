import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';

// Built file names change with their content, so the offline file list has to be
// generated from the finished build rather than written by hand.
function offlineWorker() {
  return {
    name: 'offline-worker',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        // The Android app is a large download that is no use offline.
        const publicFiles = readdirSync('public').filter((file) => !file.endsWith('.apk'));
        const files = ['./', ...Object.keys(bundle).filter((f) => f !== 'index.html'), ...publicFiles];

        const hash = createHash('sha256');
        for (const item of Object.values(bundle)) hash.update(item.code ?? item.source);
        for (const file of publicFiles) hash.update(readFileSync(join('public', file)));
        const template = readFileSync('src/sw.js', 'utf8');
        hash.update(template);

        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: template
            .replace('__VERSION__', hash.digest('hex').slice(0, 12))
            .replace("'__FILES__'", JSON.stringify(files)),
        });
      },
    },
  };
}

export default defineConfig({
  // Older Android phones can have a web engine from 2020.
  build: { target: ['chrome83', 'safari15'] },
  // Relative paths let the same build run at a domain root or in a subfolder.
  base: './',
  plugins: [offlineWorker()],
});
