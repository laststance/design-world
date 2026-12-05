import { memo } from 'react'
import type { ReactElement } from 'react'

import { ChevronDownIcon, ChevronRightIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  COLUMN_NOTE_CLASS,
  NEXT_ARROW_CLASS,
  PINNED_OPTION_CLASS,
  PINNED_OPTION_STATE_CLASS,
  PLACEHOLDER_CLASS,
  SAMPLE_FIELD_CLASS,
  SAMPLE_OPTION_CLASS,
  SAMPLE_PANEL_CLASS,
  UNAVAILABLE_WORD_CLASS,
} from './class-names.ts'

/** What {@link SampleOption} draws. */
interface SampleOptionProps {
  /** The option's words. */
  readonly label: string
  /** The look the pointer or the keyboard gives it: a key of {@link PINNED_OPTION_CLASS}. */
  readonly pinned?: keyof typeof PINNED_OPTION_CLASS
  /** The look of an open, chosen or disabled option: a key of {@link PINNED_OPTION_STATE_CLASS}. */
  readonly stateLook?: keyof typeof PINNED_OPTION_STATE_CLASS
  /** Whether the option has the arrow of a next level. */
  readonly hasArrow?: boolean
}

/**
 * An option pinned in one state, for the state key: the same face as a real option, with the state held on by plain
 * classes instead of by the pointer or the keyboard.
 *
 * @param props - The words and the pinned look.
 * @returns The sample option.
 */
function SampleOption({
  label,
  pinned = 'rest',
  stateLook,
  hasArrow = false,
}: SampleOptionProps): ReactElement {
  return (
    <div
      className={`${SAMPLE_OPTION_CLASS} ${PINNED_OPTION_CLASS[pinned]} ${stateLook === undefined ? '' : PINNED_OPTION_STATE_CLASS[stateLook]}`}
    >
      <span>{label}</span>
      {stateLook === 'disabled' ? (
        <span className={UNAVAILABLE_WORD_CLASS}>Unavailable</span>
      ) : hasArrow ? (
        <span className={NEXT_ARROW_CLASS}>
          <ChevronRightIcon />
        </span>
      ) : null}
    </div>
  )
}

/**
 * The states of the cascader, named. The field and its panel above are the real thing; here each state is held still
 * beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'empty-field',
    name: 'Empty field',
    description:
      'Nothing is chosen: the field says Choose a place in a quieter grey.',
    sample: (
      <div className={SAMPLE_FIELD_CLASS}>
        <span className={PLACEHOLDER_CLASS}>Choose a place</span>
        <span className="text-neutral-300">
          <ChevronDownIcon />
        </span>
      </div>
    ),
  },
  {
    id: 'chosen-path',
    name: 'Chosen path',
    description:
      'After an end point is chosen the field writes the whole path, each level divided by a slash.',
    sample: (
      <div className={SAMPLE_FIELD_CLASS}>
        <span>Marlowe Coast / Tern Point / Windle</span>
        <span className="text-neutral-300">
          <ChevronDownIcon />
        </span>
      </div>
    ),
  },
  {
    id: 'option-rest',
    name: 'Option at rest',
    description:
      'An option nobody is touching. An arrow says a next level lies behind it.',
    sample: <SampleOption hasArrow label="Highmoor" />,
  },
  {
    id: 'option-hover',
    name: 'Hover',
    description:
      'The pointer is over the option: its row turns lighter. A touch screen has no hover.',
    sample: <SampleOption hasArrow label="Highmoor" pinned="hover" />,
  },
  {
    id: 'option-focus',
    name: 'Focus',
    description:
      'The keyboard is on the option: a white outline runs along the inside of its row.',
    sample: <SampleOption hasArrow label="Highmoor" pinned="focus" />,
  },
  {
    id: 'option-press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on the option: its row turns a little darker.',
    sample: <SampleOption hasArrow label="Highmoor" pinned="press" />,
  },
  {
    id: 'option-open',
    name: 'Open option',
    description:
      'The option whose next level is showing stays lighter, so the path to the last column can be followed.',
    sample: <SampleOption hasArrow label="Highmoor" stateLook="expanded" />,
  },
  {
    id: 'option-chosen',
    name: 'On the chosen path',
    description:
      'When the panel opens again, each option of the chosen path is bold.',
    sample: <SampleOption hasArrow label="Highmoor" stateLook="chosen" />,
  },
  {
    id: 'option-disabled',
    name: 'Disabled option',
    description:
      'An option that cannot be chosen says Unavailable in words and does nothing when pressed.',
    sample: <SampleOption label="Saltmere" stateLook="disabled" />,
  },
  {
    id: 'column-loading',
    name: 'Loading column',
    description:
      'A branch that has to be fetched shows Loading places while the list is on its way.',
    sample: (
      <div className={SAMPLE_PANEL_CLASS}>
        <p className={COLUMN_NOTE_CLASS}>Loading places…</p>
      </div>
    ),
  },
  {
    id: 'column-empty',
    name: 'Empty column',
    description:
      'A branch with nothing in it says so, and the keyboard stays on the option that opened it.',
    sample: (
      <div className={SAMPLE_PANEL_CLASS}>
        <p className={COLUMN_NOTE_CLASS}>Nothing here yet.</p>
      </div>
    ),
  },
]

/**
 * The key of the cascader's states: a list with a pinned sample of each state beside its name and a sentence. The
 * field above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: the field re-renders on every key press and leaves the
 * key alone.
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
      intro="Every state of the cascader, held still and named. Use the field above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
