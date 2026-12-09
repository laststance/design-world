/**
 * The favicon route, `/favicon.ico`: the build step that writes the site's icon as a file at the address that browsers,
 * crawlers and other tools ask for when they read no icon link. Every page's head names the icon itself, written into
 * the link's address (Blume's `favicon`, its mark in black on a light browser and in white on a dark one), so the site
 * kept no file of it and `/favicon.ico` answered 404 (#541). The integration in `blume.config.ts` injects this route
 * as a prerendered one: the file holds the picture of the head's first icon link, the one a reader of no colour
 * scheme takes, and the project keeps no picture of its own (`site-assets.test.ts`).
 */
import { blumeData } from '../../lib/blume-data.ts'

import { icoOfPng, pngOfDataAddress } from './site-icon.ts'

/**
 * Answers `/favicon.ico` with the site's icon, packed as an ICO file of one picture.
 *
 * Astro calls it once at build time and writes the response to the file.
 *
 * @returns The ICO file.
 *
 * @example
 * ```ts
 * GET().headers.get('Content-Type') // => 'image/x-icon'
 * ```
 */
export function GET(): Response {
  return new Response(
    icoOfPng(pngOfDataAddress(blumeData.config.favicon.href)),
    {
      headers: { 'Content-Type': 'image/x-icon' },
    },
  )
}
