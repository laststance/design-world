import { memo } from 'react'
import type { ReactElement } from 'react'

import { ArrowIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  MINI_BAR_CLASS,
  MINI_BUTTON_CLASS,
  MINI_FOCUS_CLASS,
  MINI_FRAME_CLASS,
  MINI_PANEL_CLASS,
  MINI_SCRIM_CLASS,
} from './class-names.ts'
import { STATE_NAMES } from './off-canvas-model.ts'
import type { StateKey as StateKeyId } from './off-canvas-model.ts'

/** What {@link MiniWindow} draws. */
interface MiniWindowProps {
  /** The state to hold still. */
  readonly kind: StateKeyId
}

/**
 * A made-up window pinned in one state, for the key: the bar with the menu button, the panel in the place the state
 * gives it, and the scrim as dark as the state makes it. It is a picture, so it holds nothing that takes focus.
 *
 * @param props - The state to draw.
 * @returns The window.
 */
function MiniWindow({ kind }: MiniWindowProps): ReactElement {
  const isInline = kind === 'inline'
  // A panel half out of the window shows its right half: its mark stands in that half, so that the window's edge cuts nothing
  const isMoving = kind === 'opening' || kind === 'closing'
  return (
    <span className={MINI_FRAME_CLASS} data-sample={kind}>
      <span className="flex h-full">
        {/* The wide layout's menu is a column of the page, so the content shifts right */}
        {isInline ? (
          <span className="w-10 border-r border-white/15 bg-neutral-800" />
        ) : null}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={MINI_BAR_CLASS}>
            {isInline ? null : (
              <span
                className={`${MINI_BUTTON_CLASS} ${kind === 'focusReturned' ? MINI_FOCUS_CLASS : ''}`}
              >
                ≡
              </span>
            )}
            <span className="h-1.5 w-8 rounded-full bg-white/30" />
          </span>
          <span className="m-1.5 block h-3 rounded-xs bg-white/10" />
          <span className="m-1.5 mt-0 block h-3 rounded-xs bg-white/10" />
        </span>
      </span>
      {isInline ? null : (
        <>
          <span
            className={`absolute inset-0 bg-black ${MINI_SCRIM_CLASS[kind]}`}
          />
          <span
            className={`absolute inset-y-0 left-0 grid w-14 border-r border-white/20 bg-neutral-800 text-[13px] text-neutral-300 ${isMoving ? 'items-center justify-items-end pr-2' : 'place-items-center'} ${MINI_PANEL_CLASS[kind]}`}
          >
            {kind === 'opening' ? (
              <ArrowIcon className="size-3" direction="right" />
            ) : kind === 'closing' ? (
              <ArrowIcon className="size-3" direction="left" />
            ) : (
              'Menu'
            )}
          </span>
        </>
      )}
    </span>
  )
}

/** The states of the specimen, named, each with its window pinned in that state. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: STATE_NAMES.closed,
    description:
      'The panel is off the left edge. It is invisible, out of the Tab order and out of the accessibility tree, so nothing in it can be reached by mistake.',
    sample: <MiniWindow kind="closed" />,
  },
  {
    id: 'opening',
    name: STATE_NAMES.opening,
    description:
      'The Menu button was pressed. The panel slides in, the scrim fades up, and focus moves to the Close button inside the panel.',
    sample: <MiniWindow kind="opening" />,
  },
  {
    id: 'open',
    name: STATE_NAMES.open,
    description:
      'The panel covers the left of the page and the scrim dims the rest. The page behind is out of reach: Tab wraps round inside the panel.',
    sample: <MiniWindow kind="open" />,
  },
  {
    id: 'closing',
    name: STATE_NAMES.closing,
    description:
      'Escape, the scrim, Close or a destination was pressed. The panel slides back out and the scrim fades away.',
    sample: <MiniWindow kind="closing" />,
  },
  {
    id: 'focus-returned',
    name: STATE_NAMES.focusReturned,
    description:
      'The panel is closed again and focus is back on the Menu button, in the place where the reader left off.',
    sample: <MiniWindow kind="focusReturned" />,
  },
  {
    id: 'inline',
    name: STATE_NAMES.inline,
    description:
      'In a wide window the same menu is a column of the page: no button, no scrim, no trap, and nothing hidden.',
    sample: <MiniWindow kind="inline" />,
  },
]

/**
 * The key of the off canvas states: a list with a pinned sample of each state beside its name and a sentence. The
 * window above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a state change re-renders the page and leaves the key
 * alone. Both layouts draw it under the window.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export const StateKey = memo(function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the off canvas panel, held still and named. Use the Menu button and the keyboard above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
