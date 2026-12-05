import { shownSystems } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'

/** The section's name, which the index's first line and its heading go by. */
export const SYSTEMS_LABEL = 'Systems'

/** The index's one headline. */
export const SYSTEMS_HEADLINE = 'Design systems'

/** What the index says it is, in one sentence of the site's own words. */
export const SYSTEMS_LEAD =
  'One page for each design system: what it is, whom it serves, its principles and its tokens, the entries of the Atlas it has a name for, and the official pages to read.'

/** One system as a card of the index shows it. */
interface SystemCard {
  readonly id: string
  readonly title: string
  /** The system's page, which the card's title links. */
  readonly address: `/${string}`
  readonly maker: string
  /** What the system is, in one sentence. */
  readonly description: string
  /** "6 sources". */
  readonly sourceCount: string
}

/** Everything the systems' index shows, worked out before it renders. */
interface SystemsIndexView {
  /** "8 systems", or "1 system". */
  readonly count: string
  /** One card per system, by title. */
  readonly cards: readonly SystemCard[]
}

/**
 * Works out what the systems' index shows: how many systems there are and a card for each.
 *
 * `SystemsIndex.astro` calls it while the page renders, and the index's Markdown copy while Blume writes it.
 *
 * @param catalog - The catalog.
 * @returns The count and the cards, by title; none while no system is written.
 *
 * @example
 * ```ts
 * systemsIndexView(catalog).cards.map((card) => card.title) // => ['Atlassian Design System', 'Primer']
 * ```
 */
export function systemsIndexView(catalog: Catalog): SystemsIndexView {
  const systems = shownSystems(catalog)
  return {
    count: countWords(systems.length, 'system', 'systems'),
    cards: systems.map((system) => ({
      id: system.id,
      title: system.title,
      address: system.address,
      maker: system.maker,
      description: system.description,
      sourceCount: countWords(system.read.length, 'source', 'sources'),
    })),
  }
}
