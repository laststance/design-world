/**
 * The JSON index route, `/variants.json`: lists every shown variant in the build with its entry id and the address of
 * its JSON file, carrying the same schema version as each variant's record. The integration in `blume.config.ts`
 * injects it as a prerendered static route so no adapter or server runs it.
 */
import { loadCatalog } from '../../lib/catalog.ts'

import { variantIndexRecord } from './variant-record.ts'

/** What Astro hands the route at build time: the site's base address (`APIContext`). */
interface VariantsIndexEndpointContext {
  readonly site: URL | undefined
}

/**
 * Answers `/variants.json` with the versioned index of every variant the build shows, indented for reading.
 *
 * Astro calls it once at build time and writes the response to `dist/variants.json`.
 *
 * @param context - The site's base address from Astro.
 * @returns The versioned index as JSON.
 *
 * @example
 * ```ts
 * await GET({ site: undefined }).json() // => { version: 1, variants: [{ id: 'drawer--overlay', ... }] }
 * ```
 */
export function GET(context: VariantsIndexEndpointContext): Response {
  const index = variantIndexRecord(loadCatalog(), context.site?.href)
  return new Response(`${JSON.stringify(index, null, 2)}\n`, {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}
