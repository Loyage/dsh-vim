/**
 * Publish-consistency guard: keeps the npm tarball and the dsh loader
 * contract in sync. Catches the P0 failure classes before they ship —
 * missing `cordis.patch.yml` in `files`, a dangling `./invariant` export,
 * an uppercase (unpublishable) package name, exports pointing at files
 * that don't exist.
 *
 * Requires a build: `lib/` must exist. `pnpm install` runs `prepare` →
 * tsdown, and CI runs `pnpm build` before `pnpm test`; locally run
 * `pnpm build` first if `lib/` is absent.
 */
/// <reference types="node" />
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

interface PackageJson {
  name: string
  files: string[]
  exports: Record<string, string | { types?: string; default?: string }>
  dsh: { bundle: { patch: string } }
}

/** Repo root: vitest runs from the project directory (pnpm test / CI). */
const ROOT = process.cwd()

async function readPkg(): Promise<PackageJson> {
  return JSON.parse(await readFile(resolve(ROOT, 'package.json'), 'utf8')) as PackageJson
}

describe('publish consistency guard', () => {
  it('package name is npm-valid (lowercase, no uppercase scope)', async () => {
    const pkg = await readPkg()
    expect(pkg.name).toMatch(/^[a-z0-9][a-z0-9-]*$/)
    expect(pkg.name).toBe('dsh-vim')
  })

  it('every exports target resolves to an existing file', async () => {
    const pkg = await readPkg()
    for (const [subpath, target] of Object.entries(pkg.exports)) {
      if (subpath === './src/*') continue // wildcard directory export
      const value =
        typeof target === 'string' ? target : (target.default ?? target.types)
      expect(value, `exports[${subpath}] has no resolvable target`).toBeDefined()
      const abs = resolve(ROOT, value as string)
      expect(existsSync(abs), `exports[${subpath}] -> ${value} missing`).toBe(true)
    }
  })

  it('dsh.bundle.patch ships in the tarball (files list)', async () => {
    const pkg = await readPkg()
    const patch = pkg.dsh.bundle.patch.replace(/^\.\//, '')
    expect(pkg.files).toContain(patch)
    expect(existsSync(resolve(ROOT, patch))).toBe(true)
  })

  it('every files entry exists and the adapter builds its invariant', async () => {
    const pkg = await readPkg()
    for (const entry of pkg.files) {
      expect(
        existsSync(resolve(ROOT, entry)),
        `files entry "${entry}" missing`,
      ).toBe(true)
    }
    expect(
      existsSync(resolve(ROOT, 'lib/adapter-deepseek-harness/invariant.js')),
    ).toBe(true)
  })
})
