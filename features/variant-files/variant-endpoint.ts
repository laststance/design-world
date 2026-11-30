/**
 * The JSON route, `/api/variant/<variant-id>.json`: a variant as data for an agent. The integration in
 * blume.config.ts injects it as a prerendered route, so the build writes one static file per variant it shows and
 * none for any other id; no adapter or server runs it.
 */
import { loadCatalog } from '../../lib/catalog.ts'
import type { Entry, Variant } from '../../lib/catalog.ts'

import { variantRecord, variantRecordPaths } from './variant-record.ts'

/** What Astro hands the route for each page: the page's props and the site's address (Astro's `APIContext`). */
interface VariantEndpointContext {
  readonly props: { readonly entry: Entry; readonly variant: Variant }
  readonly site: URL | undefined
}

/**
 * Lists the JSON files the build writes: one per variant the build shows.
 *
 * Astro calls it once while it builds the route's pages.
 *
 * @returns One path per shown variant, with the variant and its entry as props.
 *
 * @example
 * ```ts
 * getStaticPaths()[0]?.params // => { id: 'drawer--overlay' } in the review build
 * ```
 */
export function getStaticPaths(): ReturnType<typeof variantRecordPaths> {
  return variantRecordPaths(loadCatalog())
}

/**
 * Answers `/api/variant/<variant-id>.json` with the variant's record, indented for reading.
 *
 * Astro calls it at build time for each path of {@link getStaticPaths} and writes the response to the file.
 *
 * @param context - The page's props and the site's address.
 * @returns The record as JSON.
 *
 * @example
 * ```ts
 * await GET({ props: { entry: drawer, variant: push }, site: undefined }).json() // => { id: 'drawer--push', ... }
 * ```
 */
export function GET(context: VariantEndpointContext): Response {
  const record = variantRecord(
    context.props.entry,
    context.props.variant,
    context.site?.href,
  )
  return new Response(`${JSON.stringify(record, null, 2)}\n`, {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}
