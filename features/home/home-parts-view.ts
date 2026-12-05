import { entryById } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'

import { partsTriedWords } from './home-parts.ts'

/**
 * The words that stand in the caption of the home page's stage before a part is reached: they say what the stage is and
 * how it names the parts. Without a script the caption stays at them.
 */
export const HOME_PARTS_INTRO =
  'Try the parts. Each one is named as you reach it.'

/** What the stage is called to a screen reader and in the Markdown copy: it has no visible heading, the caption leads. */
export const HOME_PARTS_LABEL = 'Try the parts'

/** The name of the made-up form the parts stand in: nothing of a real product, only a small order of seed packets. */
export const HOME_FORM_NAME = 'Seed packets'

/** The sizes of seed packet the made-up form offers, the first of them chosen: the words of the Segmented control. */
export const HOME_PACKET_SIZES = ['Small', 'Medium', 'Large'] as const

/**
 * The parts of the stage in the order the form shows them, each with the word the made-up form labels it with. The ids
 * are Atlas entries: a part's name, its definition and its address come from the entry, never from this table. The
 * Progress bar counts the others, so it stands last.
 */
const HOME_FORM_PARTS = [
  { id: 'segmented-control', label: 'Packet size' },
  { id: 'stepper', label: 'How many' },
  { id: 'slider', label: 'Water per week' },
  { id: 'switch', label: 'Reminders' },
  { id: 'checkbox', label: 'Gift note' },
  { id: 'progress-bar', label: null },
] as const

/** The id of one of the stage's parts: the id of the Atlas entry that names it. */
type HomePartId = (typeof HOME_FORM_PARTS)[number]['id']

/** One part of the stage as the page draws it: the form's own label, and the Atlas entry that names the part. */
export interface HomePart {
  readonly id: HomePartId
  /** The word the made-up form labels the part with ("Packet size"); the words of the count for the Progress bar. */
  readonly label: string
  /** The entry's name: what the part is called, shown under the parts as it is reached. */
  readonly name: string
  /** The entry's one-sentence definition. */
  readonly definition: string
  /** The entry's address: where the name beside the part leads. */
  readonly address: string
}

/** What the home page's stage draws: the published parts, in the form's order. */
interface HomePartsView {
  /** The parts whose entries are published, in the form's order, each at most once. */
  readonly parts: readonly HomePart[]
  /** The same parts by id, for the markup that draws each part's control; a part that is not published is missing. */
  readonly byId: Readonly<Partial<Record<HomePartId, HomePart>>>
  /** How many parts the Progress bar counts: every published part but itself. */
  readonly countable: number
}

/**
 * Works out what the home page's stage draws, from the catalog: a part whose entry is not published is left out (a
 * part cannot be named by an entry that is not there), and the Progress bar is left out while nothing else is there to
 * count. With no part at all the answer is `null`, so that the page draws no stage.
 *
 * `HomeParts.astro` calls it while the home page builds, and the home page's Markdown copy while Blume writes it.
 *
 * @param catalog - The catalog.
 * @returns The published parts, or `null` while none is published.
 *
 * @example
 * ```ts
 * homePartsView(catalog)?.parts.map((part) => part.name)
 * // => ['Segmented control', 'Stepper', 'Slider', 'Switch', 'Checkbox', 'Progress bar']
 * ```
 */
export function homePartsView(catalog: Catalog): HomePartsView | null {
  const published = HOME_FORM_PARTS.flatMap((formPart) => {
    const entry = entryById(catalog, formPart.id)
    // A part whose entry is not published is not drawn
    return entry === undefined ? [] : [{ formPart, entry }]
  })
  const countable = published.filter(
    ({ formPart }) => formPart.id !== 'progress-bar',
  ).length
  const parts = published
    // The count has nothing to count while no other part is drawn
    .filter(({ formPart }) => formPart.id !== 'progress-bar' || countable > 0)
    .map(({ formPart, entry }) => ({
      id: formPart.id,
      label: formPart.label ?? partsTriedWords(0, countable),
      name: entry.title,
      definition: entry.definition,
      address: entry.address,
    }))
  // With no part published the page has no stage
  if (parts.length === 0) {
    return null
  }
  return {
    parts,
    byId: Object.fromEntries(parts.map((part) => [part.id, part])),
    countable,
  }
}
