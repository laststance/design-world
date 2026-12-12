import type { ReactElement } from 'react'

import { revealKeyboardFocus } from './focus-reveal.ts'
import type { SpecimenPage } from './specimen-pages.ts'

/**
 * The way from a specimen page opened on its own to the name of what it shows (#492): a band under the specimen with one
 * pill, an arrow and the entry's title, which opens the entry's page on the same variant. The specimen document draws it
 * (`.specimen-entry` in `SpecimenDocument.astro`, over every layer of the specimen, with only the pill taking a press).
 *
 * A popup of Base UI hands the keyboard's focus on a frame after the Tab key that leaves it, so the browser's own scroll
 * and the Tab key's reveal ({@link revealFocusedElements}) miss it, and the pill took the focus under the window's foot:
 * the pill brings itself into view whenever the keyboard's focus lands on it ({@link revealKeyboardFocus}).
 *
 * The specimen host renders it after the specimen, only on a page opened on its own: a page drawn as the stage frames it
 * has the entry's own name above the stage, and none of it shows in the stage's frame, the stills or their trees.
 *
 * @param props - `entryLink`: the entry's title and its page on this variant.
 * @returns The band with its pill.
 *
 * @example
 * ```tsx
 * <SpecimenEntryLink entryLink={{ title: 'Drawer', address: '/atlas/components/drawer?variant=drawer--push' }} />
 * ```
 */
export function SpecimenEntryLink({
  entryLink,
}: {
  readonly entryLink: SpecimenPage['entryLink']
}): ReactElement {
  return (
    <nav aria-label="Design World" className="specimen-entry">
      <a
        className="specimen-entry-link"
        href={entryLink.address}
        onFocus={(event) => {
          revealKeyboardFocus(event.currentTarget)
        }}
      >
        <span className="specimen-entry-arrow">← </span>
        {entryLink.title}
      </a>
    </nav>
  )
}
