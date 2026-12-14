import { resolve } from 'path';
import { defineConfig } from 'electron-vite';

export default defineConfig({
  main: {},
  preload: {
    build: {
      rollupOptions: {
        input: {
          index: resolve('src/preload/index.ts'),
          menu: resolve('src/preload/menu.ts'),
          site: resolve('src/preload/site.ts'),
          prompt: resolve('src/preload/prompt.ts'),
        },
      },
    },
  },
  renderer: {
    build: {
      rollupOptions: {
        input: {
          index: resolve('src/renderer/index.html'),
          menu: resolve('src/renderer/menu.html'),
          prompt: resolve('src/renderer/prompt.html'),
        },
      },
    },
  },
});
