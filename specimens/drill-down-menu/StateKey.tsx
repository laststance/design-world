import { memo } from 'react'
import type { ReactElement } from 'react'

import { NextLevelIcon, PreviousLevelIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  ARROW_CLASS,
  BACK_BUTTON_CLASS,
  PINNED_ITEM_CLASS,
  PINNED_ITEM_STATE_CLASS,
  SAMPLE_ROW_CLASS,
  TITLE_ROW_CLASS,
  WORD_CLASS,
} from './class-names.ts'

/** What {@link SampleRow} draws. */
interface SampleRowProps {
  /** The row's words. */
  readonly label: string
  /** The look the pointer or the keyboard gives it: a key of {@link PINNED_ITEM_CLASS}. */
  readonly pinned?: keyof typeof PINNED_ITEM_CLASS
  /** The look of a disabled or a chosen item: a key of {@link PINNED_ITEM_STATE_CLASS}. */
  readonly stateLook?: keyof typeof PINNED_ITEM_STATE_CLASS
  /** Whether the row has the arrow of a next level. */
  readonly hasArrow?: boolean
}

/**
 * A row pinned in one state, for the state key: the same face as a real item, with the state held on by plain classes
 * instead of by the pointer or the keyboard.
 *
 * @param props - The words and the pinned look.
 * @returns The sample row.
 */
function SampleRow({
  label,
  pinned = 'rest',
  stateLook,
  hasArrow = false,
}: SampleRowProps): ReactElement {
  return (
    <div
      className={`${SAMPLE_ROW_CLASS} ${PINNED_ITEM_CLASS[pinned]} ${stateLook === undefined ? '' : PINNED_ITEM_STATE_CLASS[stateLook]}`}
    >
      <span>{label}</span>
      {stateLook === 'disabled' ? (
        <span className={WORD_CLASS}>Unavailable</span>
      ) : stateLook === 'chosen' ? (
        <span className={WORD_CLASS}>Chosen</span>
      ) : hasArrow ? (
        <span className={ARROW_CLASS}>
          <NextLevelIcon className="size-4" />
        </span>
      ) : null}
    </div>
  )
}

/**
 * The states of the menu, named. The menu above is the real thing; here each state is held still beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'item-rest',
    name: 'Item at rest',
    description:
      'An item nobody is touching. An arrow at its end says a next level lies behind it.',
    sample: <SampleRow hasArrow label="Brushes" />,
  },
  {
    id: 'item-hover',
    name: 'Hover',
    description:
      'The pointer is over the item: its row turns lighter. A touch screen has no hover.',
    sample: <SampleRow hasArrow label="Brushes" pinned="hover" />,
  },
  {
    id: 'item-focus',
    name: 'Focus',
    description:
      'The keyboard is on the item: a white outline runs along the inside of its row.',
    sample: <SampleRow hasArrow label="Brushes" pinned="focus" />,
  },
  {
    id: 'item-press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on the item: its row turns a little darker.',
    sample: <SampleRow hasArrow label="Brushes" pinned="press" />,
  },
  {
    id: 'item-disabled',
    name: 'Disabled item',
    description:
      'An item that cannot be chosen says Unavailable in words, and the keyboard can still land on it.',
    sample: <SampleRow label="Gift cards" stateLook="disabled" />,
  },
  {
    id: 'item-chosen',
    name: 'Chosen leaf',
    description:
      'An item that has no next level acts when it is chosen: it stays bold and says Chosen.',
    sample: <SampleRow label="Size 6" stateLook="chosen" />,
  },
  {
    id: 'level-title',
    name: 'Level title',
    description:
      'Each level names itself in small capitals above its items, so the reader knows where the slide led.',
    sample: <p className={TITLE_ROW_CLASS}>Round brushes</p>,
  },
  {
    id: 'back-button',
    name: 'Back button',
    description:
      'From the second level on, a Back button names the level it returns to. Left, Backspace and Escape do the same.',
    sample: (
      <div className={BACK_BUTTON_CLASS}>
        <span className={ARROW_CLASS}>
          <PreviousLevelIcon className="size-4" />
        </span>
        Back to Studio supplies
      </div>
    ),
  },
]

/**
 * The key of the menu's states: a list with a pinned sample of each state beside its name and a sentence. The menu
 * above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: the menu re-renders on every press and leaves the key
 * alone.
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
      intro="Every state of the menu, held still and named. Use the menu above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
