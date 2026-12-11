import { entryById } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'

/** The heading of the Atlas index's section of reading paths. */
export const READING_PATHS_HEADING = 'Reading paths'

/** The words that lead into the paths: what a path is, so that a reader knows why its entries stand in that order. */
export const READING_PATHS_LEAD =
  'Each path is one job and the entries to read for it, in order.'

/** The fewest entries a path keeps and still stands: under it, a path is a link or two and leads nowhere in order. */
const LEAST_STEPS = 3

/** A reading path as it is written: one job, and the ids of its entries in the order to read them. */
interface ReadingPathPlan {
  /** The path's own id, which names its heading for the list it heads. */
  readonly id: string
  /** The job, in a reader's words: "Build a form". */
  readonly job: string
  /** The entries, by id, in the order a reader takes them. */
  readonly entryIds: readonly string[]
}

/**
 * The Atlas's reading paths (#487): each a job a reader comes with and the entries to read for it, in order. Written once
 * here; the entries are found through the catalog by id, so a title or an address is never written twice.
 * `reading-paths.test.ts` fails on an id that names no entry.
 */
export const READING_PATHS: readonly ReadingPathPlan[] = [
  {
    id: 'build-a-form',
    job: 'Build a form',
    entryIds: [
      'form',
      'form-field',
      'text-input',
      'required-field-indicator',
      'inline-validation',
      'error-message',
    ],
  },
  {
    id: 'show-loading',
    job: 'Show that something is loading',
    entryIds: [
      'progress-indicator',
      'spinner',
      'skeleton',
      'progress-bar',
      'empty-state',
    ],
  },
  {
    id: 'lay-out-a-page',
    job: 'Lay out a page',
    entryIds: [
      'breakpoints',
      'container',
      'twelve-column-grid',
      'spacing-scale',
      'visual-hierarchy',
      'responsive-layout',
    ],
  },
  {
    id: 'work-with-a-keyboard',
    job: 'Make it work with a keyboard',
    entryIds: [
      'keyboard-accessibility',
      'focus-order',
      'focus-visible',
      'focus-ring',
      'skip-link',
      'landmark-regions',
    ],
  },
]

/** One entry of a path, as its row links it. */
interface ReadingStep {
  /** Where the step stands in its path, from 1: the number the row shows before the entry's name. */
  readonly number: number
  readonly title: string
  readonly address: string
}

/** A reading path as the Atlas draws it: its job, how many entries it holds and the entries in order. */
interface ReadingPath {
  /** The id of the path's heading, which names the list it heads (`reading-path-build-a-form`). */
  readonly headingId: string
  readonly job: string
  /** "6 entries". */
  readonly count: string
  readonly steps: readonly ReadingStep[]
}

/**
 * Works out the Atlas index's reading paths from {@link READING_PATHS}: each path's entries found by id, an entry that is
 * not published left out, and a path left with fewer than {@link LEAST_STEPS} not drawn, so that no row leads nowhere.
 *
 * `ReadingPaths.astro` calls it while the Atlas index builds, and the page's Markdown copy while Blume writes it.
 *
 * @param catalog - The catalog.
 * @param plans - The paths as written; {@link READING_PATHS} unless a test passes its own.
 * @returns The paths that stand, in the order they are written; none while no path keeps enough entries.
 *
 * @example
 * ```ts
 * readingPaths(catalog)[0]
 * // => { headingId: 'reading-path-build-a-form', job: 'Build a form', count: '6 entries', steps: [{ number: 1, title: 'Form', address: '/atlas/components/form' }, ...] }
 * ```
 */
export function readingPaths(
  catalog: Catalog,
  plans: readonly ReadingPathPlan[] = READING_PATHS,
): ReadingPath[] {
  return plans.flatMap((plan) => {
    const entries = plan.entryIds.flatMap((id) => {
      const entry = entryById(catalog, id)
      // An entry that is not published leaves its step out
      return entry === undefined ? [] : [entry]
    })
    // The steps are numbered as they stand, so a step left out leaves no gap in the numbers
    const steps = entries.map((entry, index) => ({
      number: index + 1,
      title: entry.title,
      address: entry.address,
    }))
    // A path of a link or two is no path
    if (steps.length < LEAST_STEPS) {
      return []
    }
    return [
      {
        headingId: `reading-path-${plan.id}`,
        job: plan.job,
        count: countWords(steps.length, 'entry', 'entries'),
        steps,
      },
    ]
  })
}
