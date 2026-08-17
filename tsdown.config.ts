import { defineConfig } from 'tsdown'

export default defineConfig({
  name: 'dsh-vim',
  entry: [
    'src/index.ts',
    // DeepSeek Harness adapter entries (host + client + invariant)
    'src/adapter-deepseek-harness/index.ts',
    'src/adapter-deepseek-harness/invariant.ts',
    'src/adapter-deepseek-harness/client/index.ts',
  ],
  outDir: 'lib',
  format: ['esm'],
  platform: 'node',
  target: 'es2024',
  dts: true,
  clean: true,
  fixedExtension: false,
})
