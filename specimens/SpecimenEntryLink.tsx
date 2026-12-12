import { useLayoutEffect, useRef } from 'react'
import type { ReactElement } from 'react'

import { watchEntryLinkRoom } from './entry-link-room.ts'
import type { SpecimenPage } from './specimen-pages.ts'

/**
 * The way from a specimen page opened on its own to the name of what it shows (#492): a band under the specimen with one
 * pill, an arrow and the entry's title, which opens the entry's page on the same variant. The specimen document draws it
 * (`.specimen-entry` in `SpecimenDocument.astro`) under every layer of the specimen, and the band leaves the page while a
 * layer holds the page or stands where the pill would stand at the page's end ({@link watchEntryLinkRoom}, #886).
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
  const band = useRef<HTMLElement>(null)
  // Before the band is first painted: it leaves at once where a layer already holds the page or its foot
  useLayoutEffect(() => {
    const element = band.current
    // The band is in the page from its first render
    if (element === null) {
      return undefined
    }
    return watchEntryLinkRoom(window, element)
  }, [])
  return (
    <nav aria-label="Design World" className="specimen-entry" ref={band}>
      <a className="specimen-entry-link" href={entryLink.address}>
        <span className="specimen-entry-arrow">← </span>
        {entryLink.title}
      </a>
    </nav>
  )
}
