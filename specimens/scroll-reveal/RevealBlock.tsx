import type { ReactElement, TransitionEvent } from 'react'

import type { RevealBlockData } from './blocks.ts'
import {
  BLOCK_CLASS,
  BLOCK_TEXT_CLASS,
  BLOCK_TITLE_CLASS,
  SWATCH_CLASS,
} from './class-names.ts'
import { BLOCK_ID_ATTRIBUTE } from './reveal-dom.ts'
import type { BlockState } from './reveal-model.ts'

/** What {@link RevealBlock} draws. */
interface RevealBlockProps {
  /** The block's words and colour. */
  readonly block: RevealBlockData
  /** Where the block stands and how long its fade waits. */
  readonly state: BlockState
  /** Called with the block's id when its own fade ends or is cut short. */
  readonly onSettle: (id: string) => void
}

/**
 * Tells the page that a block's own fade is over. A transition of something inside the block (the colour square has
 * none today) would bubble up here too, so only the block's own end counts.
 *
 * @param event - The transition event the block's element got.
 * @param id - The block's id.
 * @param onSettle - Called with the id when the event is the block's own.
 *
 * @example
 * ```ts
 * settleOwnTransition(event, 'route', (id) => dispatch({ type: 'settle', id }))
 * ```
 */
function settleOwnTransition(
  event: Pick<TransitionEvent<HTMLElement>, 'target' | 'currentTarget'>,
  id: string,
  onSettle: (id: string) => void,
): void {
  // A transition that began on a child is the child's, not the block's
  if (event.target === event.currentTarget) {
    onSettle(id)
  }
}

/**
 * One block of the page: a place that never moves, and the card inside it that fades and lifts. The place carries the
 * block's id and its status (`data-reveal`: waiting, revealing, revealed), which the observer and the classes of the card
 * read; keeping the lift on the card and not on the place means the observer measures the block where it will rest,
 * so that a block waiting 24 px low does not come in later than it should. The card's transition delay carries the
 * stagger.
 *
 * The specimen draws one for each block of the page.
 *
 * @param props - The block, its state and what to do when its fade ends.
 * @returns The block.
 *
 * @example
 * ```tsx
 * <RevealBlock block={BLOCKS[0]} onSettle={settle} state={{ status: 'waiting', delayMs: 0 }} />
 * ```
 */
export function RevealBlock({
  block,
  state,
  onSettle,
}: RevealBlockProps): ReactElement {
  const attributes = { [BLOCK_ID_ATTRIBUTE]: block.id }
  return (
    <div {...attributes} className="group/reveal" data-reveal={state.status}>
      <article
        className={BLOCK_CLASS}
        onTransitionCancel={(event) => {
          settleOwnTransition(event, block.id, onSettle)
        }}
        onTransitionEnd={(event) => {
          settleOwnTransition(event, block.id, onSettle)
        }}
        style={{
          transitionDelay:
            state.status === 'revealing' ? `${String(state.delayMs)}ms` : '0ms',
        }}
      >
        <span
          aria-hidden="true"
          className={`${SWATCH_CLASS} ${block.swatchClass}`}
        />
        <div>
          <h3 className={BLOCK_TITLE_CLASS}>{block.title}</h3>
          <p className={BLOCK_TEXT_CLASS}>{block.text}</p>
        </div>
      </article>
    </div>
  )
}
