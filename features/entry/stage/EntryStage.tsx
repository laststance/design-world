import type { ReactElement } from 'react'

import type { FirstScreenView } from './first-screen-view.ts'
import { PromptPanel } from './PromptPanel.tsx'
import { useSelectedVariant } from './stage-hooks.ts'
import { Stage } from './Stage.tsx'

/**
 * The first screen of an entry page, as one island rendered on the server in place: the stage at the left (the
 * variants running, one at a time) and, at the right, the Prompt of the variant on the stage, the entry's checks and
 * the copy control. On a narrow screen they stack in reading order: stage, then Prompt and checks. An entry whose
 * build shows no variant gets no stage, only its own Prompt and checks.
 *
 * The first screen (`EntryFirstScreen.astro`) renders it with `client:load`. The server renders every variant's
 * still, Prompt and label; the page's CSS shows the one the address names until the island hydrates and after.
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
    <div className="entry-first-screen" data-entry-stage="">
      {selected && <Stage onSelect={select} selected={selected} view={view} />}
      <PromptPanel selected={selected} view={view} />
    </div>
  )
}
