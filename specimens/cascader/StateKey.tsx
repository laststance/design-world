import { memo } from 'react'
import type { ReactElement, ReactNode } from 'react'

import {
  ChevronDownIcon,
  NextLevelIcon,
  PreviousLevelIcon,
} from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  EMPTY_NOTE,
  FIRST_LIST_NAME,
  LOADING_NOTE,
  backWordsOf,
} from './cascader-model.ts'
import {
  BACK_BUTTON_CLASS,
  COLUMN_NOTE_CLASS,
  DRILL_LIST_CLASS,
  LEVEL_TITLE_CLASS,
  NEXT_ARROW_CLASS,
  OPTION_CLASS,
  PINNED_OPTION_CLASS,
  PINNED_OPTION_STATE_CLASS,
  PLACEHOLDER_CLASS,
  SAMPLE_DRILL_PANEL_CLASS,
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
          <NextLevelIcon />
        </span>
      ) : null}
    </div>
  )
}

/**
 * An option of the one-list panel at rest with a next level behind it, for a picture of the panel: the live option's
 * classes and words, as a picture with no role and no Tab stop (`DESIGN.md`, "State key").
 *
 * @param props - The option's words.
 * @returns The sample option.
 */
function SampleListOption({
  label,
}: {
  /** The option's words. */
  readonly label: string
}): ReactElement {
  return (
    <div className={OPTION_CLASS}>
      <span>{label}</span>
      <span className={NEXT_ARROW_CLASS}>
        <NextLevelIcon />
      </span>
    </div>
  )
}

/** What {@link SampleLevel} draws. */
interface SampleLevelProps {
  /** The list the Back button returns to. */
  readonly backTo: string
  /** The name of the level, over its list. */
  readonly level: string
  /** What stands under the name: the level's options, or the words that stand in their place. */
  readonly children: ReactNode
}

/**
 * The one-list panel held still on a level, for the state key: the Back button and the level's name over what the level
 * holds, in the live panel's own classes and words. It is a picture, with no button, role or data attribute: the tests
 * of the live panel ask the whole page for those, and the key stands before the panel's popup on the page.
 *
 * @param props - The list Back returns to, the level's name and what stands under it.
 * @returns The sample panel.
 */
function SampleLevel({
  backTo,
  level,
  children,
}: SampleLevelProps): ReactElement {
  return (
    <div className={SAMPLE_DRILL_PANEL_CLASS}>
      <span className={BACK_BUTTON_CLASS}>
        <PreviousLevelIcon />
        {backWordsOf(backTo)}
      </span>
      <p className={LEVEL_TITLE_CLASS}>{level}</p>
      <div className={DRILL_LIST_CLASS}>{children}</div>
    </div>
  )
}

/** The field with nothing chosen, as both layouts show it. */
const EMPTY_FIELD_STATE: NamedState = {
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
}

/** The field with a path chosen, as both layouts show it. */
const CHOSEN_PATH_STATE: NamedState = {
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
}

/** The looks an option takes from nobody, the pointer, the keyboard and a press, in both layouts. */
const OPTION_STATES: readonly NamedState[] = [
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
]

/** An option of the chosen path and one that cannot be chosen, in both layouts. */
const CHOSEN_AND_DISABLED_STATES: readonly NamedState[] = [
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
      'An option that cannot be chosen says Unavailable in words. A press on it opens nothing and chooses nothing, and the panel stays open.',
    sample: <SampleOption label="Saltmere" stateLook="disabled" />,
  },
]

/**
 * The states of the cascader whose panel lays each level in a column beside the last, named. The field and its panel
 * above are the real thing; here each state is held still beside its name.
 */
const COLUMNS_STATES: readonly NamedState[] = [
  EMPTY_FIELD_STATE,
  CHOSEN_PATH_STATE,
  ...OPTION_STATES,
  {
    id: 'option-open',
    name: 'Open option',
    description:
      'The option whose next level is showing stays lighter, so the path to the last column can be followed.',
    sample: <SampleOption hasArrow label="Highmoor" stateLook="expanded" />,
  },
  ...CHOSEN_AND_DISABLED_STATES,
  {
    id: 'column-loading',
    name: 'Loading column',
    description:
      'A branch that has to be fetched shows Loading places while the list is on its way.',
    sample: (
      <div className={SAMPLE_PANEL_CLASS}>
        <p className={COLUMN_NOTE_CLASS}>{LOADING_NOTE}</p>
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
        <p className={COLUMN_NOTE_CLASS}>{EMPTY_NOTE}</p>
      </div>
    ),
  },
]

/**
 * The states of the cascader whose panel shows one list at a time, named in its own words: an option with a next level
 * opens that level in the list's place, so no option stays lighter beside it and there is no column (#1078).
 */
const ONE_LIST_STATES: readonly NamedState[] = [
  EMPTY_FIELD_STATE,
  CHOSEN_PATH_STATE,
  ...OPTION_STATES,
  {
    id: 'level-opened',
    name: 'Opened level',
    description:
      "An option with a next level opens it in the list's place: the level's name stands over its options, under a Back button that names the list before.",
    sample: (
      <SampleLevel backTo={FIRST_LIST_NAME} level="Marlowe Coast">
        <SampleListOption label="Ashby Reach" />
        <SampleListOption label="Tern Point" />
      </SampleLevel>
    ),
  },
  ...CHOSEN_AND_DISABLED_STATES,
  {
    id: 'level-loading',
    name: 'Loading list',
    description:
      'A level that has to be fetched shows Loading places under its name while its list is on its way.',
    sample: (
      <SampleLevel backTo="Highmoor" level="Eastfold">
        <p className={COLUMN_NOTE_CLASS}>{LOADING_NOTE}</p>
      </SampleLevel>
    ),
  },
  {
    id: 'level-empty',
    name: 'Empty list',
    description:
      'A level with nothing in it says so under its name, and Back returns to the list before.',
    sample: (
      <SampleLevel backTo={FIRST_LIST_NAME} level="Quietfen">
        <p className={COLUMN_NOTE_CLASS}>{EMPTY_NOTE}</p>
      </SampleLevel>
    ),
  },
]

/** What {@link StateKey} draws. */
interface StateKeyProps {
  /** How the panel above lays its levels out: the key names that layout's states. */
  readonly layout: 'columns' | 'drill'
}

/**
 * The key of the cascader's states: a list with a pinned sample of each state beside its name and a sentence. The
 * field above it is the real thing; this is the page naming what each look is, for the layout of its own panel: the
 * columns name an open option and a column that loads or is empty, the one-list panel an opened level and a list that
 * loads or is empty (#1078).
 *
 * Its layout never changes, so it is memoised: the field re-renders on every key press and leaves the key alone. The
 * cascader's field renders it under itself, with the layout of its panel.
 *
 * @param props - The layout of the panel above.
 * @returns The key.
 *
 * @example
 * ```tsx
 * <StateKey layout="drill" />
 * ```
 */
export const StateKey = memo(function StateKey({
  layout,
}: StateKeyProps): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the cascader, held still and named. Use the field above to see each one as it happens."
      states={layout === 'columns' ? COLUMNS_STATES : ONE_LIST_STATES}
    />
  )
})
