/**
 * Package-owned invariant companion for the dsh-vim adapter.
 * @module dsh-vim/adapter-deepseek-harness/invariant
 */

/* jscpd:ignore-start */
import type { Context } from '@deepseek-ai/cordis'
import type { InvariantInstaller } from '@deepseek-ai/dsh-invariants'

const PACKAGE_NAME = '@loyage/dsh-vim'

/** Cordis companion plugin name. */
export const name = 'dsh-vim-invariant'
/** Service required before the companion can reserve package ownership. */
export const inject = ['invariants']

/**
 * No runtime invariant: a browser-side keyboard engine over the rendered
 * tree — it emits no cordis events and owns no cross-plugin mutable state;
 * mode, keymap, and arbitration behavior are asserted by this package's
 * specs.
 */
const install: InvariantInstaller = () => {}

/**
 * Register this package's invariant companion.
 * @param ctx - Cordis context carrying the invariant service.
 * @returns the installed registration's disposer after setup succeeds.
 */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
/* jscpd:ignore-end */
