import { absoluteAddress, partsOf, pickAtAddress } from '../../lib/catalog.ts'
import type { Catalog, GalleryPick } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'
import {
  sharedTitleName,
  sharedTitleStyle,
} from '../../lib/shared-transitions.ts'
import type { SourceSection } from '../entry/entry-view.ts'
import { reportProblemAddress } from '../entry/report-problem.ts'

/** What each place of a pick is called in the list of kinds the rows carry: a gallery. */
const PLACE_KIND = 'Gallery'

/** One entry of the Atlas that carries the name of a part of the screen, as a row of links shows it. */
interface PartRow {
  readonly title: string
  /** The entry's page. */
  readonly address: string
  /** The entry's definition, in one sentence. */
  readonly note: string
  /** The inline style of the row's title: the name it shares with the title of the entry's page. */
  readonly titleStyle: string
}

/** Everything a pick page shows, worked out before it renders. */
interface PickPageView {
  readonly pick: GalleryPick
  /** "5 things". */
  readonly lookForCount: string
  /** The places that hold examples, as a section of source rows: each gallery as the publisher, each address a link out. */
  readonly findInSection: SourceSection
  /** The entries of the Atlas that carry the names of the screen's parts; none while no entry carries one. */
  readonly partRows: readonly PartRow[]
  /** "3 entries". */
  readonly partCount: string
  /** Where "Report a problem" leads: a new issue with this page's address filled in. */
  readonly reportProblemAddress: string
}

/**
 * Works out what a pick page shows: the things to look for, the places that hold examples (each a gallery and the
 * address of its page for this kind of screen), the entries of the Atlas that carry the names of the screen's parts,
 * and the issue link.
 *
 * `PickPage.astro` calls it with the page's own address while the page renders. The entries are found through the
 * catalog by the names the pick gives ({@link partsOf}): no entry is listed by hand.
 *
 * @param catalog - The catalog.
 * @param pageAddress - The address of the page the tag is on.
 * @param siteUrl - The site's base address, or `null` while it has none; the issue then names the page's path.
 * @returns The page's view.
 * @throws When the page is no pick's: the tag belongs in a pick's file only.
 *
 * @example
 * ```ts
 * pickPageView(loadCatalog(), '/galleries/picks/data-tables', null).lookForCount // => '6 things'
 * ```
 */
export function pickPageView(
  catalog: Catalog,
  pageAddress: string,
  siteUrl: string | null,
): PickPageView {
  const pick = pickAtAddress(catalog, pageAddress)
  // The tag belongs on a pick's page only
  if (!pick) {
    throw new Error(
      `<PickPage /> is on ${pageAddress}, which is no pick's page. It belongs in the files under content/galleries/picks/ with type: pick.`,
    )
  }
  const parts = partsOf(catalog, pick)
  return {
    pick,
    lookForCount: countWords(pick.lookFor.length, 'thing', 'things'),
    findInSection: {
      heading: 'Where to look',
      id: 'where-to-look',
      count: countWords(pick.findIn.length, 'place', 'places'),
      rows: pick.findIn.map((place) => ({
        title: place.title,
        url: place.url,
        publisher: place.galleryName,
        kind: PLACE_KIND,
        lookFor: place.lookFor,
      })),
    },
    partRows: parts.map((entry) => ({
      title: entry.title,
      address: entry.address,
      note: entry.definition,
      titleStyle: sharedTitleStyle(sharedTitleName('entry', entry.id)),
    })),
    partCount: countWords(parts.length, 'entry', 'entries'),
    reportProblemAddress: reportProblemAddress({
      title: pick.title,
      address: absoluteAddress(pick.address, siteUrl),
    }),
  }
}
