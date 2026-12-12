import type { ReactElement } from 'react'

import type { SpecimenPage } from './specimen-pages.ts'

/**
 * The way from a specimen page opened on its own to the name of what it shows (#492): a band under the specimen with one
 * pill, an arrow and the entry's title, which opens the entry's page on the same variant. The specimen document draws it
 * (`.specimen-entry` in `SpecimenDocument.astro`, over every layer of the specimen, with only the pill taking a press).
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
      <a className="specimen-entry-link" href={entryLink.address}>
        <span className="specimen-entry-arrow">← </span>
        {entryLink.title}
      </a>
    </nav>
  )
}
