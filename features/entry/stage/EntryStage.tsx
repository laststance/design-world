import type { ReactElement } from 'react'

import type { FirstScreenView } from './first-screen-view.ts'
import { SidePanel } from './SidePanel.tsx'
import { useSelectedVariant } from './stage-hooks.ts'
import { Stage } from './Stage.tsx'

/**
 * The first screen of an entry page, as one island rendered on the server in place: the stage (the variants running,
 * one at a time) and what the entry is used for and its checks. They stand beside each other only where the page's
 * column is wide enough for a stage that is never drawn under 0.85 of its window (the frame's container asks, not the
 * window); otherwise the stage takes the column and they stand under it, in reading order. An entry whose build shows
 * no variant gets no stage, only its Used for and checks.
 *
 * The first screen (`EntryFirstScreen.astro`) renders it with `client:load`. The server renders every variant's
 * still; the page's CSS shows the one the address names until the island hydrates and after.
 *
 * @param props - The first screen's view, worked out on the server.
 * @returns The first screen.
 *
 * @example
 * ```astro
 * <EntryStage client:load view={view.firstScreen} />
 * ```
 */
export function EntryStage({
  view,
}: {
  readonly view: FirstScreenView
}): ReactElement {
  const [selectedId, select] = useSelectedVariant(
    view.variants.map((variant) => variant.id),
  )
  const selected = view.variants.find((variant) => variant.id === selectedId)
  return (
    // The frame is what the page's CSS asks the width of: a grid cannot ask its own
    <div className="first-screen-frame">
      <div className="entry-first-screen" data-entry-stage="">
        {selected && (
          <Stage onSelect={select} selected={selected} view={view} />
        )}
        <SidePanel view={view} />
      </div>
    </div>
  )
}
