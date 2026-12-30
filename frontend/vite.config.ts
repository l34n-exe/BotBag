import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  return {
    plugins: [vue()],

    // Optimizaciones de dependencias en producción
    optimizeDeps: {
      exclude: ['vite-plugin-pwa'],
    },

    // Precargar recursos críticos en index.html (especialmente para SPAs)
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('/node_modules/vue/') || id.includes('/node_modules/@vue/')) {
              return 'vendor'
            }
          },
        },
      },
      // Purgar comentarios y metadatos no necesarios para reducir bundle size
      minify: !mode.startsWith('development'),
    },

    // Servidor de desarrollo con opciones mejoradas
    server: {
      hmr: {
        overlay: true,
      },
      port: 5173,
    },

    // Resolver imports antes del build para evitar errores en producción
    resolve: {
      alias: {
        '@': '/src',
      },
    },
  }
})
