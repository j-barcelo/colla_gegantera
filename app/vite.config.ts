import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => {
  const isCapacitor = mode === 'capacitor';
  const nodeMajor = Number(process.versions.node.split('.')[0]);
  let base = '/app/';
  if (isCapacitor) {
    base = '/';
  } else if (command === 'build') {
    base = './';
  }

  return {
    base,
    server: {
      host: true,
      allowedHosts: true,
      fs: {
        strict: false,
      },
      proxy: {
        '/api': {
          target: process.env.VITE_API_URL || 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
        '/storage': {
          target: process.env.VITE_API_URL || 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
      },
    },
    plugins: [
      vue(),
      ...(!isCapacitor
        ? [
            VitePWA({
              devOptions: {
                enabled: true,
              },
              injectRegister: 'script-defer',
              registerType: 'autoUpdate',
              includeAssets: ['favicon.svg', 'favicon.png', 'icon-512.png'],
              manifest: {
                name: 'Colla Gegantera - Gestió',
                short_name: 'Colla',
                description: 'App de gestió interna per a colles geganteres',
                theme_color: '#000000',
                background_color: '#000000',
                display: 'standalone',
                orientation: 'portrait',
                start_url: './',
                scope: './',
                icons: [
                  {
                    src: 'favicon.svg',
                    sizes: 'any',
                    type: 'image/svg+xml',
                    purpose: 'any',
                  },
                  {
                    src: 'favicon.png',
                    sizes: '192x192',
                    type: 'image/png',
                    purpose: 'any maskable',
                  },
                  {
                    src: 'icon-512.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'any maskable',
                  },
                ],
              },
              workbox: {
                skipWaiting: true,
                clientsClaim: true,
                globPatterns: ['**/*.{js,css,svg,png,woff2}'],
                navigateFallback: null,
                runtimeCaching: [
                  {
                    urlPattern: ({ request }) => request.mode === 'navigate',
                    handler: 'NetworkFirst',
                    options: {
                      cacheName: 'app-shell-html',
                    },
                  },
                ],
              },
            }),
          ]
        : []),
    ],
    resolve: {
      alias: [
        { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
        {
          find: '@shared/styles/tools',
          replacement: fileURLToPath(new URL('../shared/styles/_tools.scss', import.meta.url)),
        },
        {
          find: /^@shared\/styles(\/index(\.scss)?)?$/,
          replacement: fileURLToPath(new URL('../shared/styles/index.scss', import.meta.url)),
        },
        { find: '@shared/assets', replacement: fileURLToPath(new URL('../shared/assets', import.meta.url)) },
        { find: '@shared', replacement: fileURLToPath(new URL('../shared/src', import.meta.url)) },
      ],
    },
    build: {
      outDir: isCapacitor ? 'dist' : '../public/app',
      emptyOutDir: true,
      rolldownOptions: {
        treeshake: {
          moduleSideEffects: [{ test: /@ionic[\\/]core[\\/]components[\\/]ion-.*\.js$/, sideEffects: false }],
        },
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      execArgv: nodeMajor >= 25 ? ['--no-experimental-webstorage'] : [],
      setupFiles: [fileURLToPath(new URL('./tests/setup.ts', import.meta.url))],
      include: ['tests/Unit/**/*.spec.ts', '../shared/tests/Unit/**/*.spec.ts'],
      coverage: {
        allowExternal: true,
        reporter: ['text', 'lcov', 'html'],
        exclude: [
          'src/main.ts',
          'tests/**',
          '../shared/tests/**',
          '../shared/src/locales/**',
          '../shared/src/core/icons/**',
          '../shared/src/core/constants/**',
          '../shared/src/**/types/**',
          '../shared/src/index.ts',
          '**/*.d.ts',
          '**/*.scss',
          '**/*.css',
        ],
      },
    },
  };
});
