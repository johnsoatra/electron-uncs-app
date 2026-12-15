import { readFileSync } from 'fs';
import { resolve } from 'path';
import { parseEnv } from 'util';
import { defineConfig } from 'electron-vite';

const env = parseEnv(readFileSync(resolve('.env'), 'utf8'));

export default defineConfig({
  main: {
    define: Object.fromEntries(
      Object.entries(env).map(([key, value]) => [`process.env.${key}`, JSON.stringify(value)]),
    ),
  },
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
