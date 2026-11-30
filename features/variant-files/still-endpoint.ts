/**
 * The still route, `/stills/<variant-id>.png` and `/stills/<variant-id>.narrow.png`: the build step that copies a
 * variant's stills from beside its file into the build's output. The integration in blume.config.ts injects it as a prerendered route, so a build holds the
 * stills of the variants it shows and no other: the production build holds no still of a draft.
 */
import { loadCatalog, readStill } from '../../lib/catalog.ts'

import { stillPaths } from './variant-record.ts'
import type { StillPath } from './variant-record.ts'

/** What Astro hands the route for each page (part of Astro's `APIContext`). */
interface StillEndpointContext {
  readonly props: StillPath['props']
}

/**
 * Lists the stills the build copies: those of the variants the build shows.
 *
 * Astro calls it once while it builds the route's files.
 *
 * @returns One path per still of the shown variants.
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
 * Answers a still's address with its bytes, read from beside the variant's file.
 *
 * Astro calls it at build time for each path of {@link getStaticPaths} and writes the response to the file. Blume
 * runs every build from the project's folder.
 *
 * @param context - The page's props: the variant, and which of its stills.
 * @returns The PNG.
 *
 * @example
 * ```ts
 * GET({ props: { variant: overlay, size: 'narrow' } }).headers.get('Content-Type') // => 'image/png'
 * ```
 */
export function GET(context: StillEndpointContext): Response {
  const { variant, size } = context.props
  return new Response(readStill(process.cwd(), variant, size), {
    headers: { 'Content-Type': 'image/png' },
  })
}
