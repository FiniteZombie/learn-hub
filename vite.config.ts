import { readFileSync } from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

function devPlaybookAssetPlugin(): Plugin {
  const playbookPath = path.resolve(process.cwd(), 'docs/dev-playbook.md');
  return {
    name: 'learn-hub-dev-playbook-asset',
    configureServer(server) {
      server.middlewares.use('/dev-playbook.md', (_req, res, next) => {
        try {
          const content = readFileSync(playbookPath, 'utf8');
          res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
          res.end(content);
        } catch (err) {
          next(err);
        }
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'dev-playbook.md',
        source: readFileSync(playbookPath, 'utf8'),
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [
    devPlaybookAssetPlugin(),
    VitePWA({
      registerType: 'prompt',
      manifest: false,
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,json,webmanifest,md}'],
        globIgnores: ['prototypes/**'],
        importScripts: ['./share-target-sw.js'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/\/prototypes(?:\/|$)/],
      },
    }),
  ],
});
