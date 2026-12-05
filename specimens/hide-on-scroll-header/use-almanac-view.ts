import { useState } from 'react'

import type { SectionName } from './articles.ts'

/** What the person has chosen to look at in the almanac. */
interface AlmanacView {
  /** The words typed in the header's search field. */
  readonly query: string
  /** Called with the words typed in the search field. */
  readonly onQueryChange: (query: string) => void
  /** The section the page shows. */
  readonly section: SectionName
  /** Called with the section chosen in the header's menu. */
  readonly onSectionChange: (section: SectionName) => void
}

/**
 * Keeps the two choices the header offers: the words of the search and the section of the menu. They only change what
 * the made-up page lists and is titled, and take no part in when the header hides.
 *
 * The specimen calls it once.
 *
 * @returns The search words, the section and the two handlers.
 *
 * @example
 * ```tsx
 * const { query, section, onQueryChange, onSectionChange } = useAlmanacView()
 * ```
 */
export function useAlmanacView(): AlmanacView {
  const [query, onQueryChange] = useState('')
  const [section, onSectionChange] = useState<SectionName>('Front page')
  return { query, onQueryChange, section, onSectionChange }
}
