import {
  ATLAS_ADDRESS,
  isLive,
  shownDecisions,
  shownVariants,
  VARIANTS_ADDRESS,
} from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'
import { ABOUT_PAGES, SITE_DESCRIPTION } from '../../lib/site.ts'
import { entriesInAreasLine } from '../indexes/index-lists.ts'
import { variantTile } from '../variants-index/variants-index-view.ts'

/** The home page's title: the tab's words, the name of its link in the page tree and its entry in search. */
export const HOME_TITLE = 'Design World'

/**
 * The home page's one headline, set at the display step: what the site is for, as the question of a person who has
 * seen a thing and cannot name it, which the lead and the search field under it answer.
 */
export const HOME_HEADLINE = 'What is that thing called?'

/**
 * The home page's lead under the headline: the site's sentence, so that the page, its description for a search engine
 * (`content/index.mdx` says the same words, and `home-view.test.ts` fails when the two differ), its social card and
 * `llms.txt` say one thing.
 */
export const HOME_LEAD = SITE_DESCRIPTION

/**
 * The heading of the home page's list of areas: the one name the top bar, the footer, the 404 and the Atlas index give
 * the list of areas ("The opening of a front door", DESIGN.md).
 */
export const HOME_ATLAS_HEADING = 'Atlas'

/** The label of the home page's main action, the white pill. */
const BROWSE_THE_ATLAS = 'Browse the Atlas'

/** The label of the home page's other action, a dark pill. */
const SEE_EVERY_VARIANT = 'See every variant'

/** A pill of the page's opening: where it leads and whether it is the page's main action. */
interface OpeningAction {
  readonly label: string
  readonly address: string
  /** Whether the pill is white, the one main action of the page. */
  readonly isMain: boolean
}

/** What the home page's opening shows under its headline. */
interface HomeOpening {
  /** "345 entries in 14 areas", "150 variants", "1 decision"; none while nothing is published. */
  readonly facts: readonly string[]
  /** The pills, the main action first; only the places that are live. */
  readonly actions: readonly OpeningAction[]
}

/**
 * Lists the facts under the home page's lead: the entries and their areas, the variants and the decisions, all from the
 * catalog and never from a number written out. The page sets them in one line with a dot between.
 *
 * {@link homeOpening} calls it while the page builds.
 *
 * @param catalog - The catalog.
 * @returns The facts; none while no entry is published.
 *
 * @example
 * ```ts
 * homeFacts(catalog) // => ['345 entries in 14 areas', '150 variants', '1 decision']
 * ```
 */
export function homeFacts(catalog: Catalog): string[] {
  const entriesAndAreas = entriesInAreasLine(catalog)
  // Nothing published says nothing of its size
  if (entriesAndAreas === null) {
    return []
  }
  const decisionCount = shownDecisions(catalog).length
  return [
    entriesAndAreas,
    countWords(shownVariants(catalog).length, 'variant', 'variants'),
    // A site with no decision does not count one
    ...(decisionCount > 0
      ? [countWords(decisionCount, 'decision', 'decisions')]
      : []),
  ]
}

/**
 * Works out the home page's opening below its headline and lead: the facts and the pills, so that no pill leads to a
 * place with nothing published (every list of links asks {@link isLive}).
 *
 * `HomePage.astro` calls it while the page builds, and the home page's Markdown copy while Blume writes it.
 *
 * @param catalog - The catalog.
 * @returns The facts, and the pills with the main action first.
 *
 * @example
 * ```ts
 * homeOpening(catalog).actions.map((action) => action.label) // => ['Browse the Atlas', 'See every variant']
 * ```
 */
export function homeOpening(catalog: Catalog): HomeOpening {
  const actions: OpeningAction[] = [
    {
      label: BROWSE_THE_ATLAS,
      address: ATLAS_ADDRESS,
      isMain: true,
    },
    {
      label: SEE_EVERY_VARIANT,
      address: VARIANTS_ADDRESS,
      isMain: false,
    },
  ]
  return {
    facts: homeFacts(catalog),
    actions: actions.filter((action) => isLive(catalog, action.address)),
  }
}

/**
 * The variants that the home page's worked example is picked from, one on each arrival
 * ({@link showRandomExample}). A person chose them by looking at each still beside the first plain phrase of its entry:
 * at the example's width (36rem) the picture shows what the phrase says. Most stills are sheets of states whose text is
 * too small there, so the list is written out and no rule over the catalog makes it. The first one is what the server
 * draws, for a reader with no script and for the page's Markdown copy.
 */
const WORKED_EXAMPLE_VARIANT_IDS: readonly string[] = [
  'drawer--overlay',
  'modal--confirm',
  'keyboard-shortcuts-dialog--two-column-keycaps',
  'scheduler--week-grid-with-suggestion',
  'clock-dial--hour-then-minute',
  'color-picker--accent-colour',
  'image-cropper--crop-box',
  'hud-panel--states',
  'lightbox--states',
  'floating-navbar--pill-over-page',
  'pie-chart--survey-answers',
  'express-checkout--wallet-first-payment-modal',
  'kanban-board--columns',
  'spreadsheet--cells-and-formulas',
  'offline-indicator--blurred-reconnect-overlay',
  'one-thing-per-page--full-screen-question',
  'notification-center--bell-rail-panel',
  'comparison-slider--states',
  'diff-viewer--unified-diff-gutters',
  'node-graph--canvas',
  'comparison-table--plans',
  'bento-grid--states',
  'calendar--booking-month',
  'gauge--readouts',
]

/** The words over the worked example, which say that it is one case of what the search field above it does. */
export const WORKED_EXAMPLE_LABEL = 'For example'

/** A worked example of the home page: a description a reader might type, the name it returns and a still of it. */
export interface WorkedExample {
  /** The entry's own first plain phrase (`describedAs`): "panel that slides out from the right edge". */
  readonly description: string
  /** The name the description returns: the entry's title. */
  readonly name: string
  /** The entry opened on the variant (`?variant=<id>`), which the whole example links. */
  readonly address: string
  /** The address of the variant's still. */
  readonly still: string
  /** The still's own width in pixels, so that the page keeps its room before the picture arrives. */
  readonly stillWidth: number
  /** The still's own height in pixels. */
  readonly stillHeight: number
}

/**
 * Works out the worked examples that the home page picks one of, under the search field: for each variant of
 * {@link WORKED_EXAMPLE_VARIANT_IDS} the first plain phrase of its entry, the entry's name and the variant's still, so
 * that a reader sees what the field does before typing (the design's choice B of 2026-11-30, #483; another one on each
 * visit since #1157). Every word comes from the catalog; the page writes out only the label.
 *
 * `HomePage.astro` calls it while the page builds, and the home page's Markdown copy, which takes the first, while Blume
 * writes it.
 *
 * @param catalog - The catalog.
 * @returns The examples in the order of the list, without one whose variant, still or plain phrase is not published, so
 * that no example leads nowhere; none while no variant of the list is published.
 *
 * @example
 * ```ts
 * homeWorkedExamples(catalog)[0]
 * // => { description: 'panel that slides out from the right edge', name: 'Drawer', address: '/atlas/components/drawer?variant=drawer--overlay', still: '/stills/drawer--overlay.png', stillWidth: 1024, stillHeight: 576 }
 * ```
 */
export function homeWorkedExamples(catalog: Catalog): WorkedExample[] {
  const shownById = new Map(
    shownVariants(catalog).map((shown) => [shown.variant.id, shown]),
  )
  return WORKED_EXAMPLE_VARIANT_IDS.flatMap((id) => {
    const shown = shownById.get(id)
    // A variant that is not published has no page to lead to
    if (shown === undefined) {
      return []
    }
    const [description] = shown.entry.describedAs
    const { address, still, stillWidth, stillHeight } = variantTile(
      shown.entry,
      shown.variant,
      'eager',
    )
    // With no plain phrase, or no recorded still, the example has nothing to show
    if (description === undefined || still === null) {
      return []
    }
    return [
      {
        description,
        name: shown.entry.title,
        address,
        still,
        stillWidth,
        stillHeight,
      },
    ]
  })
}

/** The address of the page that tells a coding agent what to read, one of {@link ABOUT_PAGES}. */
const AGENTS_ADDRESS = '/agents'

/** The closing panel's one sentence: what the page it points to offers an agent, in the site's own words. */
const AGENTS_PANEL_SENTENCE =
  'A coding agent can read any page as Markdown, the whole site as plain text and each variant as JSON, with no key and no account.'

/** The home page's closing panel, which points a coding agent to the page written for it. */
interface AgentsPanel {
  /** The page's own title, which is the panel's heading and the words of its pill: "For agents". */
  readonly title: string
  readonly sentence: string
  readonly address: string
}

/**
 * Works out the short panel that closes the home page and points coding agents to `/agents`, named by that page's own title
 * ({@link ABOUT_PAGES}), so that the panel and the footer's link call the page one name (#483).
 *
 * `HomePage.astro` calls it while the page builds, and the home page's Markdown copy while Blume writes it.
 *
 * @param catalog - The catalog.
 * @returns The panel; `null` while the page for agents is not live, so that the panel never leads to an empty place.
 *
 * @example
 * ```ts
 * homeAgentsPanel(catalog)
 * // => { title: 'For agents', sentence: 'A coding agent can read any page as Markdown, ...', address: '/agents' }
 * ```
 */
export function homeAgentsPanel(catalog: Catalog): AgentsPanel | null {
  const page = ABOUT_PAGES.find(({ path }) => path === AGENTS_ADDRESS)
  // A page that is not in the About section, or holds nothing, gets no panel
  if (page === undefined || !isLive(catalog, page.path)) {
    return null
  }
  return {
    title: page.label,
    sentence: AGENTS_PANEL_SENTENCE,
    address: page.path,
  }
}
