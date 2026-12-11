/**
 * The route of a variant's registry item, `/r/<variant-id>.json`: the variant's code in the shadcn format, which
 * `npx shadcn@latest add <address>` installs into a project. The integration in `blume.config.ts` injects it as a
 * prerendered route, so the build writes one static file for each variant it shows and none for any other id.
 */
import { loadCatalog } from '../../lib/catalog.ts'
import type { Entry, Variant } from '../../lib/catalog.ts'

import { registryItemOf, registryItemPaths } from './registry-item.ts'

/** What Astro hands the route for each file: the variant and its entry (Astro's `APIContext`). */
interface RegistryItemEndpointContext {
  readonly props: { readonly entry: Entry; readonly variant: Variant }
}

/**
 * Lists the registry items the build writes: one for each shown variant.
 *
 * Astro calls it once while it builds the route's files.
 *
 * @returns One path for each shown variant, with the variant and its entry as props.
 *
 * @example
 * ```ts
 * getStaticPaths()[0]?.params // => { id: 'drawer--overlay' }
 * ```
 */
export function getStaticPaths(): ReturnType<typeof registryItemPaths> {
  return registryItemPaths(loadCatalog())
}

/**
 * Answers `/r/<variant-id>.json` with the variant's registry item, indented for reading.
 *
 * Astro calls it at build time for each path of {@link getStaticPaths} and writes the response to the file.
 *
 * @param context - The variant and its entry.
 * @returns The item as JSON.
 *
 * @example
 * ```ts
 * await GET({ props: { entry: drawer, variant: overlay } }).json() // => { name: 'drawer--overlay', type: 'registry:item', ... }
 * ```
 */
export function GET(context: RegistryItemEndpointContext): Response {
  const item = registryItemOf(
    context.props.entry,
    context.props.variant,
    process.cwd(),
  )
  return new Response(`${JSON.stringify(item, null, 2)}\n`, {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}
