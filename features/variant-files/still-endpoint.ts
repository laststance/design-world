/**
 * The still route, `/stills/<variant-id>.png`: the build step that copies a variant's still from beside its file
 * into the build's output. The integration in blume.config.ts injects it as a prerendered route, so a build holds the
 * stills of the variants it shows and no other: the production build holds no still of a draft.
 */
import { loadCatalog, readStill } from '../../lib/catalog.ts'
import type { Variant } from '../../lib/catalog.ts'

import { stillPaths } from './variant-record.ts'

/** What Astro hands the route for each page (part of Astro's `APIContext`). */
interface StillEndpointContext {
  readonly props: { readonly variant: Variant }
}

/**
 * Lists the stills the build copies: one per variant the build shows that has a still.
 *
 * Astro calls it once while it builds the route's files.
 *
 * @returns One path per shown variant with a still.
 *
 * @example
 * ```ts
 * getStaticPaths().map((path) => path.params.id) // => [] in the production build while every variant is a draft
 * ```
 */
export function getStaticPaths(): ReturnType<typeof stillPaths> {
  return stillPaths(loadCatalog())
}

/**
 * Answers `/stills/<variant-id>.png` with the still's bytes, read from beside the variant's file.
 *
 * Astro calls it at build time for each path of {@link getStaticPaths} and writes the response to the file. Blume
 * runs every build from the project's folder.
 *
 * @param context - The page's props: the variant.
 * @returns The PNG.
 *
 * @example
 * ```ts
 * GET({ props: { variant: overlay } }).headers.get('Content-Type') // => 'image/png'
 * ```
 */
export function GET(context: StillEndpointContext): Response {
  return new Response(readStill(process.cwd(), context.props.variant), {
    headers: { 'Content-Type': 'image/png' },
  })
}
