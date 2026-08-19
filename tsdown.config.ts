import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve as resolvePath } from 'node:path'
import { defineConfig } from 'tsdown'
import { transform } from 'lightningcss'

const PLUGIN_ID = 'dsh-vim'

/**
 * Packages provided by the dsh host at runtime via the ModuleLoader.
 * `react` and `use-sync-external-store` must be external — bundling a second
 * copy causes dual-instance hook failures.
 */
const HOST_PACKAGES = [
  // React — provided by the shell's static module table.
  'react',
  'react-dom',
  // NOTE: use-sync-external-store is NOT in the shell seed table, so it
  // must be bundled inline. It uses require("react") which resolves to the
  // host's copy via the ModuleLoader.
  // Host plugin modules served by the loader.
  '@deepseek-ai/dsh-typert-registry',
  '@deepseek-ai/dsh-api-gateway',
  '@deepseek-ai/dsh-api-remotes',
  '@deepseek-ai/dsh-client-connection',
  '@deepseek-ai/dsh-client-runtime',
  '@deepseek-ai/dsh-client-locale',
  '@deepseek-ai/dsh-client-modules',
  '@deepseek-ai/dsh-client-ui-layout',
  '@deepseek-ai/dsh-client-ui-sidebar',
  '@deepseek-ai/dsh-client-ui-settings',
  '@deepseek-ai/dsh-client-ui-theme',
  '@deepseek-ai/dsh-client-ui-conversation',
  '@deepseek-ai/dsh-client-ui-tool',
  '@deepseek-ai/dsh-client-ui-commands',
  '@deepseek-ai/dsh-client-ui-input-trigger',
  '@deepseek-ai/dsh-client-ui-primitives',
  '@deepseek-ai/dsh-cordis-client-runner',
  '@deepseek-ai/dsh-client-runtime/client',
]

/** Match a resolved module ID against the host package list. Handles bare
 *  specifiers (`react`), subpaths (`react/jsx-runtime`), and pnpm-resolved
 *  paths (`node_modules/.pnpm/react@18…/node_modules/react/…`). */
function isHostPackage(id: string): boolean {
  return HOST_PACKAGES.some(
    (pkg) => id === pkg || id.startsWith(pkg + '/') || id.includes('/' + pkg + '/'),
  )
}

/**
 * Virtual-id wrapper keeping module CSS away from tsdown's own css pipeline.
 * The suffix matters: tsdown's guard matches ids ending in `.css`, so the
 * virtual id must not (same technique as the harness `tsdown.client.ts`).
 */
const CSS_VIRTUAL_PREFIX = '\0dsh-css:'
const CSS_VIRTUAL_SUFFIX = '.mjs'

export default defineConfig([
  // ── Host-side builds (Node ESM) ──────────────────────────────────
  {
    name: 'dsh-vim',
    entry: [
      'src/index.ts',
      'src/host.ts',
      'src/adapter-deepseek-harness/index.ts',
      'src/adapter-deepseek-harness/invariant.ts',
    ],
    outDir: 'lib',
    format: ['esm'],
    platform: 'node',
    target: 'es2024',
    dts: true,
    clean: true,
    fixedExtension: false,
  },
  // ── Client bundle (browser CJS with __ModuleLoader__.load wrapper) ──
  {
    name: `${PLUGIN_ID}/client`,
    entry: { client: 'src/adapter-deepseek-harness/client/index.ts' },
    outDir: 'lib',
    format: 'cjs',
    platform: 'browser',
    dts: false,
    clean: false,
    sourcemap: true,
    fixedExtension: false,

    deps: {
      // Externalize everything in node_modules; selectively re-bundle via alwaysBundle.
      neverBundle: true,
      alwaysBundle: (id) => !isHostPackage(id),
    },
    define: {
      'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV ?? 'production'),
      'import.meta.env.MODE': JSON.stringify(process.env.NODE_ENV ?? 'production'),
      'import.meta.env': JSON.stringify({ MODE: process.env.NODE_ENV ?? 'production' }),
    },
    plugins: [{
      // Inline CSS Modules as valid JS: compiling with lightningcss yields
      // the hashed class map, and the css text auto-injects a
      // `<style data-plugin data-plugin-css>` tag at factory execution —
      // the same contract the harness's own client bundles use, so the
      // ModuleLoader never sees a raw stylesheet it cannot fetch. A plain
      // post-processed `<style>` tag would be a JS syntax error.
      name: 'dsh-css-modules-inline',
      resolveId(source: string, importer: string | undefined) {
        if (!source.endsWith('.module.css')) return null
        const abs = importer !== undefined ? resolvePath(dirname(importer), source) : source
        return CSS_VIRTUAL_PREFIX + abs + CSS_VIRTUAL_SUFFIX
      },
      async load(virtualId: string) {
        if (!virtualId.startsWith(CSS_VIRTUAL_PREFIX)) return null
        const fileId = virtualId.slice(CSS_VIRTUAL_PREFIX.length, -CSS_VIRTUAL_SUFFIX.length)
        // The virtual id otherwise hides the physical stylesheet from Rolldown's watch graph.
        this.addWatchFile(fileId)
        const source = await readFile(fileId)
        const { code, exports: cssExports } = transform({
          filename: fileId,
          code: source,
          cssModules: { pattern: '[hash]_[local]' },
          minify: true,
        })
        const classMap: Record<string, string> = {}
        for (const [local, exp] of Object.entries(cssExports ?? {})) classMap[local] = exp.name
        // One <style data-plugin> per module file; idempotent under re-evaluation.
        return [
          `const css = ${JSON.stringify(code.toString())};`,
          `const tagId = ${JSON.stringify(`${PLUGIN_ID}/${basename(fileId)}`)};`,
          'if (typeof document !== \'undefined\' && document.querySelector(\'style[data-plugin-css=\' + JSON.stringify(tagId) + \']\') === null) {',
          '  const tag = document.createElement(\'style\');',
          `  tag.dataset.plugin = ${JSON.stringify(PLUGIN_ID)};`,
          '  tag.dataset.pluginCss = tagId;',
          '  tag.textContent = css;',
          '  document.head.appendChild(tag);',
          '}',
          `export default ${JSON.stringify(classMap)};`,
        ].join('\n')
      },
    }],
    outputOptions: {
      entryFileNames: 'client.js',
      banner: `window.__ModuleLoader__.load({ id: ${JSON.stringify(PLUGIN_ID)}, factory: (require) => {`,
      footer: 'return module.exports; } });',
      intro: 'var module = { exports: {} }; var exports = module.exports;',
    },
  },
])
