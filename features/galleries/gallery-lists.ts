import { shownGalleries, shownPicks, siteOf } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'

/** One row of a list of the Galleries page, in the shape the site's rows of links take. */
interface GalleryListRow {
  /** The words of the link. */
  readonly title: string
  /** Where the row leads: a gallery's own address, or a pick's page. */
  readonly address: string
  /** The line under the title. */
  readonly note: string
  /** The fact that stands under the note in the third grey, such as the site a gallery is on; none for a pick. */
  readonly meta?: string
  /** No name is shared with another page's title: a gallery's row leads out of the site, and a pick's page names no row. */
  readonly titleStyle: ''
  /** Further lines, each led by its label; none for a pick. */
  readonly details: readonly { readonly label: string; readonly text: string }[]
}

/**
 * The words above the list of galleries, which say where each row leads and whose words they are: every row leaves the
 * site, and the site holds no picture or sentence of the gallery's. They stand only above a list that holds a gallery.
 */
export const OPEN_A_GALLERY =
  'Each link leaves this site. What is written here is our own account of the gallery, and nothing of its own is copied.'

/**
 * The words above the list of picks, which name the step the list leads to: a row opens a kind of screen, with what to
 * look for in it. They stand only above a list that holds a pick.
 */
export const CHOOSE_A_PICK = 'Choose a kind of screen to see what to look for.'

/**
 * Lists the galleries as the rows of the Galleries page: each gallery's name as the link out, what it holds and, on a
 * line of its own, the site it is on (a line that joined the two with a dot began or ended a line on a phone), then what
 * it is good for and when to open it.
 *
 * `GalleryRows.astro` calls it while the Galleries page renders at build time, and the page's Markdown copy lists the
 * same galleries ({@link galleryListMarkdown}).
 *
 * @param catalog - The catalog.
 * @returns One row per gallery, in the order the page lists them; none while no gallery is listed.
 *
 * @example
 * ```ts
 * galleryListRows(catalog)[0]
 * // => { title: 'mui-storybook', address: 'https://github.com/laststance/mui-storybook', note: 'Running component stories', meta: 'github.com', titleStyle: '', details: [{ label: 'Good for', text: '…' }, { label: 'Open it when', text: '…' }] }
 * ```
 */
export function galleryListRows(catalog: Catalog): GalleryListRow[] {
  return shownGalleries(catalog).map((gallery) => ({
    title: gallery.name,
    address: gallery.url,
    note: gallery.kind,
    meta: siteOf(gallery.url),
    titleStyle: '',
    details: [
      { label: 'Good for', text: gallery.goodFor },
      { label: 'Open it when', text: gallery.openWhen },
    ],
  }))
}

/**
 * Lists the picks as the rows of the Galleries page: each pick's title as the link to its page, with the pick in one
 * sentence under it.
 *
 * `PickRows.astro` calls it while the Galleries page renders at build time, and the page's Markdown copy lists the same
 * picks ({@link pickListMarkdown}).
 *
 * @param catalog - The catalog.
 * @returns One row per pick, by title; none while no pick is written.
 *
 * @example
 * ```ts
 * pickListRows(catalog)[0].address // => '/galleries/picks/bento-layouts-on-a-phone'
 * ```
 */
export function pickListRows(catalog: Catalog): GalleryListRow[] {
  return shownPicks(catalog).map((pick) => ({
    title: pick.title,
    address: pick.address,
    note: pick.description,
    titleStyle: '',
    details: [],
  }))
}
