import { defineConfig } from 'tsdown'

export default defineConfig({
  name: 'dsh-vim',
  entry: ['src/index.ts'],
  outDir: 'lib',
  format: ['esm'],
  platform: 'node',
  target: 'es2024',
  dts: true,
  clean: true,
  fixedExtension: false,
})
