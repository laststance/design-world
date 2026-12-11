/**
 * The route of the registry's index, `/r/registry.json`: every shown variant's registry item, its files named without
 * their text. The integration in `blume.config.ts` injects it as a prerendered route, so no server runs it.
 */
import { loadCatalog } from '../../lib/catalog.ts'

import { registryIndexOf } from './registry-item.ts'

/** What Astro hands the route at build time: the site's base address (`APIContext`). */
interface RegistryIndexEndpointContext {
  readonly site: URL | undefined
}

/**
 * Answers `/r/registry.json` with the index of every registry item, indented for reading.
 *
 * Astro calls it once at build time and writes the response to `dist/r/registry.json`.
 *
 * @param context - The site's base address.
 * @returns The index as JSON.
 *
 * @example
 * ```ts
 * await GET({ site: undefined }).json() // => { name: 'design-world', items: [{ name: 'drawer--overlay', ... }] }
 * ```
 */
export function GET(context: RegistryIndexEndpointContext): Response {
  const index = registryIndexOf(
    loadCatalog(),
    process.cwd(),
    context.site?.href,
  )
  return new Response(`${JSON.stringify(index, null, 2)}\n`, {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}
