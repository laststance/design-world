import { liveAreas, loadCatalog } from '../../lib/catalog.ts'

/**
 * The Atlas's folder meta for Blume's page tree: its areas stand in the order every list of areas has
 * ({@link liveAreas}, which follows the order of the areas in lib/schemas.ts), where Blume would sort the folders by name (Accessibility first), and
 * the Atlas group stays open on every page, so that the areas are one press away wherever the reader is. An area is
 * closed unless the page on screen is in it.
 *
 * Blume calls it when it scans the content for the page tree, and again at each change under the dev server. Only the
 * areas that have an entry are named: an area with none has no folder in the tree (its index page is left out of the
 * build), and Blume warns about a name that orders nothing.
 *
 * @returns The folder's meta: the live areas' slugs in order, and the Atlas forced open.
 *
 * @example
 * ```ts
 * atlasFolderMeta() // => { pages: ['components', 'patterns', …], collapsed: false }
 * ```
 */
function atlasFolderMeta(): {
  readonly pages: string[]
  readonly collapsed: false
} {
  return {
    pages: liveAreas(loadCatalog()).map((area) => area.id),
    collapsed: false,
  }
}

export default atlasFolderMeta
