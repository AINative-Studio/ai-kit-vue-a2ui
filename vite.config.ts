import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [vue()],
  build: {
    // vue-tsc runs first (package.json's build script) and writes .d.ts
    // files into dist/ - vite's default emptyOutDir wipes them before
    // writing its own output, silently shipping a package with no type
    // declarations despite package.json's "types" field pointing at one.
    emptyOutDir: false,
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'AINativeAiKitVueA2UI',
      fileName: (format) => (format === 'es' ? 'index.js' : 'index.cjs'),
      formats: ['es', 'cjs'],
    },
    rollupOptions: {
      external: ['vue', 'pinia'],
      output: {
        globals: {
          vue: 'Vue',
          pinia: 'Pinia',
        },
      },
    },
    sourcemap: true,
  },
})
