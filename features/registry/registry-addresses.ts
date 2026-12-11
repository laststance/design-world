/**
 * The addresses of the registry: its index and each variant's item. A module of its own, which imports nothing, so that
 * `blume.config.ts` names the routes without loading the reader of the specimens' code.
 */

/** The address of the registry's index, which lists every item ({@link registryIndexOf}). */
export const REGISTRY_INDEX_ADDRESS = '/r/registry.json'

/**
 * Gives the address of a variant's registry item, which `npx shadcn@latest add` takes.
 *
 * The page For agents and the MCP tool `get_variant` call it.
 *
 * @param variantId - The variant's id.
 * @returns The item's address, such as `/r/drawer--overlay.json`.
 *
 * @example
 * ```ts
 * registryItemAddress('drawer--overlay') // => '/r/drawer--overlay.json'
 * ```
 */
export function registryItemAddress(variantId: string): `/r/${string}.json` {
  return `/r/${variantId}.json`
}
