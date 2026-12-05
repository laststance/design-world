import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  EMPTY_TITLE_CLASS,
  PINNED_CHOSEN_ROW_CLASS,
  PINNED_DOTS_CLASS,
  PINNED_ITEM_CLASS,
  REASON_CLASS,
  ROW_CHOSEN_CLASS,
  ROW_NAME_CLASS,
  ROW_TEXT_CLASS,
  SAMPLE_DOTS_CLASS,
  SAMPLE_EMPTY_CLASS,
  SAMPLE_ITEM_CLASS,
  SAMPLE_MENU_CLASS,
  SAMPLE_ROW_CLASS,
  SEPARATOR_CLASS,
} from './class-names.ts'
import type { DotsOrientation } from './documents-model.ts'
import { DotsIcon } from './DotsIcon.tsx'

/** What {@link SampleDots} draws. */
interface SampleDotsProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The state the button is pinned in: a key of {@link PINNED_DOTS_CLASS}. */
  readonly pinned: keyof typeof PINNED_DOTS_CLASS
  /** How the dots are drawn; lying flat by default. */
  readonly orientation?: DotsOrientation
}

/**
 * A three dots button pinned in one state, for the state key: the same circle and dots as the real button, with the
 * state held on by plain classes instead of by the pointer, the keyboard or the menu. It is a `span`, so nothing in
 * the key can take focus.
 *
 * @param props - The sample's id, its pinned state and the dots' orientation.
 * @returns The sample button.
 */
function SampleDots({
  id,
  pinned,
  orientation = 'horizontal',
}: SampleDotsProps): ReactElement {
  return (
    <span
      className={`${SAMPLE_DOTS_CLASS} ${PINNED_DOTS_CLASS[pinned]}`}
      data-sample={id}
    >
      <DotsIcon orientation={orientation} />
    </span>
  )
}

/** What {@link SampleItem} draws. */
interface SampleItemProps {
  /** The id the sample carries as `data-sample`. */
  readonly id: string
  /** The look the item is pinned in: a key of {@link PINNED_ITEM_CLASS}. */
  readonly pinned: keyof typeof PINNED_ITEM_CLASS
  /** The item's words. */
  readonly label: string
  /** The reason beside the item when it cannot be chosen; none by default. */
  readonly reason?: string
}

/**
 * A menu item pinned in one look, for the state key.
 *
 * @param props - The sample's id, its pinned look, its words and its reason.
 * @returns The sample item.
 */
function SampleItem({
  id,
  pinned,
  label,
  reason,
}: SampleItemProps): ReactElement {
  return (
    <div
      className={`${SAMPLE_ITEM_CLASS} ${PINNED_ITEM_CLASS[pinned]}`}
      data-sample={id}
    >
      {label}
      {reason === undefined ? null : (
        <span className={REASON_CLASS}>{reason}</span>
      )}
    </div>
  )
}

/**
 * The states of the three dots and of its menu, named. The list above shows each of them as it is used; here each is
 * held still beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'Three small dots in a 44 px circle with no fill. Nothing says what is behind them until the circle is pressed.',
    sample: <SampleDots id="rest" pinned="rest" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the button: the circle fills with a pale wash. A touch screen has no hover.',
    sample: <SampleDots id="hover" pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on the button: a white ring stands off the circle.',
    sample: <SampleDots id="focus" pinned="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on the button: the circle turns brighter than it does under the pointer.',
    sample: <SampleDots id="press" pinned="press" />,
  },
  {
    id: 'open',
    name: 'Open',
    description:
      'The menu is open under the button, and the circle keeps its pale fill for as long as the menu stays. The item the keyboard is on is highlighted.',
    sample: (
      <div className="flex w-full flex-col items-end gap-1" data-sample="open">
        <SampleDots id="open-button" pinned="open" />
        <div className={SAMPLE_MENU_CLASS}>
          <SampleItem id="open-item" label="Rename" pinned="highlighted" />
          <SampleItem id="open-item-next" label="Duplicate" pinned="rest" />
        </div>
      </div>
    ),
  },
  {
    id: 'disabled-item',
    name: 'Disabled item',
    description:
      'An item that cannot be chosen is dimmer, gets no highlight wash and says why in a word beside it.',
    sample: (
      <div className={SAMPLE_MENU_CLASS}>
        <SampleItem
          id="disabled-item"
          label="Publish"
          pinned="disabled"
          reason="Offline"
        />
      </div>
    ),
  },
  {
    id: 'danger-item',
    name: 'Danger item',
    description:
      'The item that destroys something stands apart under a line and is red. When the keyboard or the pointer is on it, the wash behind it turns red too, as here.',
    sample: (
      <div className={SAMPLE_MENU_CLASS}>
        <SampleItem id="danger-item-above" label="Move to…" pinned="rest" />
        <div className={SEPARATOR_CLASS} />
        <SampleItem
          id="danger-item"
          label="Delete"
          pinned="dangerHighlighted"
        />
      </div>
    ),
  },
  {
    id: 'chosen',
    name: 'Chosen',
    description:
      'The row whose action was just chosen has a green edge and says which action in words, until the next menu opens.',
    sample: (
      <div
        className={`${SAMPLE_ROW_CLASS} ${PINNED_CHOSEN_ROW_CLASS}`}
        data-sample="chosen"
      >
        <div className={ROW_TEXT_CLASS}>
          <p className={ROW_NAME_CLASS}>Budget sheet</p>
          <p className={ROW_CHOSEN_CLASS}>Rename chosen</p>
        </div>
      </div>
    ),
  },
  {
    id: 'vertical-dots',
    name: 'Vertical dots',
    description:
      'The same button with the dots standing up, the kebab. The switch above the list turns the dots of every row.',
    sample: <SampleDots id="vertical" orientation="vertical" pinned="rest" />,
  },
  {
    id: 'empty-list',
    name: 'Empty list',
    description:
      'With every document deleted the list says "No documents" in a dashed box and offers the way back.',
    sample: (
      <p
        className={`${SAMPLE_EMPTY_CLASS} ${EMPTY_TITLE_CLASS}`}
        data-sample="empty-list"
      >
        No documents
      </p>
    ),
  },
]

/**
 * The key of the three dots' states: a list with a pinned sample of each state beside its name and a sentence. The list
 * above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a choice re-renders the list and leaves the key alone.
 * The specimen draws it under the list.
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
      intro="Every state of the three dots and of its menu, held still and named. Use the list above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
