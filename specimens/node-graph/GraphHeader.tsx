import type { ReactElement } from 'react'

import { HINT_CLASS } from './class-names.ts'
import { LINE_HINT_ID, NODE_HINT_ID, PORT_HINT_ID } from './graph-dom.ts'

/**
 * The title of the specimen. It stands alone above the tool bar so that the canvas is the first thing the page shows
 * after it: the still of the stage and a reader on a phone both see the nodes without scrolling past the instructions.
 *
 * The specimen draws it first.
 *
 * @returns The heading.
 *
 * @example
 * ```tsx
 * <GraphHeader />
 * ```
 */
export function GraphHeader(): ReactElement {
  return <h1 className="text-xl font-semibold text-neutral-50">Signal graph</h1>
}

/** What {@link GraphStatus} draws. */
interface GraphStatusProps {
  /** The name of the graph's state: Idle, Selected, Dragging a node, Drawing a line and the rest. */
  readonly phaseName: string
  /** The sentence the live region says: what the last step did, or why it was refused. */
  readonly message: string
}

/**
 * What stands under the canvas: a status panel with the name of the graph's state and the live region that says each
 * step, and the list that says in words how to work the canvas by mouse, by finger and by keyboard. The panel keeps
 * room for the longest message, so that a message that wraps never moves what is under a dragging pointer. It also
 * holds the three hidden sentences that nodes, ports and lines name as their descriptions.
 *
 * The specimen draws it between the canvas and the key of states.
 *
 * @param props - The state's name and the message of the live region.
 * @returns The status panel and the instructions.
 *
 * @example
 * ```tsx
 * <GraphStatus message="Ready." phaseName="Idle" />
 * ```
 */
export function GraphStatus({
  phaseName,
  message,
}: GraphStatusProps): ReactElement {
  return (
    <>
      <div className="min-h-28 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 sm:min-h-24">
        <p className="text-xs text-neutral-300">
          State:{' '}
          <strong className="font-semibold text-neutral-50" data-graph-phase="">
            {phaseName}
          </strong>
        </p>
        <p className="mt-1 text-sm text-neutral-100" role="status">
          {message}
        </p>
      </div>
      {/* `relative`: the hidden hints below (`sr-only` is absolute) lie against this section inside the scrolling area, and never grow the page past the window */}
      <section aria-labelledby="how-heading" className="relative">
        <h2
          className="text-base font-semibold text-neutral-50"
          id="how-heading"
        >
          How to work it
        </h2>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-neutral-300">
          <li>
            Mouse or finger: drag a node by its title. Drag from a port to
            another port to draw a line, or click one port and then the other.
          </li>
          <li>
            Keyboard: Tab to a node, then the arrow keys move it, Space selects
            it, Enter renames it and Delete removes it.
          </li>
          <li>
            Keyboard line: press Enter on a port, Tab to another port and press
            Enter again. Escape cancels.
          </li>
          <li>
            A line’s diamond handle selects the line, and Delete removes it.
          </li>
        </ul>
        <p className={HINT_CLASS} id={NODE_HINT_ID}>
          Space selects. Arrow keys move. Enter renames. Delete removes.
        </p>
        <p className={HINT_CLASS} id={PORT_HINT_ID}>
          Enter starts a line here, or joins the line you started. Escape
          cancels.
        </p>
        <p className={HINT_CLASS} id={LINE_HINT_ID}>
          Space selects. Delete removes.
        </p>
      </section>
    </>
  )
}
