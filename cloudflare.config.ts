import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  accountId: 'c288a3309ef840e430e3be756d670b8f',
  worker: {
    name: 'majid-portfolio',
    entrypoint: './worker/index.js',
    compatibilityDate: '2026-12-09',
    assets: {
      notFoundHandling: 'single-page-application',
      htmlHandling: 'auto-trailing-slash',
    },
    env: {
      ASSETS: bindings.assets(),
    },
  },
});
