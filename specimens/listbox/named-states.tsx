import type { ReactElement, ReactNode } from 'react'

import { OptionMark } from '../shared/OptionMark.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  OPTION_DETAIL_CLASS,
  PINNED_OPTION_CLASS,
  PINNED_OPTION_SHAPE_CLASS,
} from './class-names.ts'

/** What {@link OptionSample} draws. */
interface OptionSampleProps {
  /** The pinned look of the option: a key of {@link PINNED_OPTION_CLASS}. */
  readonly pinned: keyof typeof PINNED_OPTION_CLASS
  /** The option's words. */
  readonly label: string
  /** The kind of mark the option has. */
  readonly kind: 'check' | 'box'
  /** Whether the option is chosen, so that its mark is filled. */
  readonly isSelected?: boolean
  /** Quiet words at the end of the option. */
  readonly detail?: string
}

/**
 * One option held still in a state: the real option's shape and mark, with the state held on by plain classes instead of
 * by the pointer, the keyboard or `aria-selected`.
 *
 * @param props - The pinned look, the words, the mark and the detail.
 * @returns The sample.
 */
function OptionSample({
  pinned,
  label,
  kind,
  isSelected = false,
  detail,
}: OptionSampleProps): ReactElement {
  return (
    <div
      className={`${PINNED_OPTION_SHAPE_CLASS} ${PINNED_OPTION_CLASS[pinned]}`}
    >
      <OptionMark isSelected={isSelected} kind={kind} />
      {label}
      {detail === undefined ? null : (
        <span className={OPTION_DETAIL_CLASS}>{detail}</span>
      )}
    </div>
  )
}

/** What {@link ListSample} draws. */
interface ListSampleProps {
  /** The options of the sample, drawn one above the next. */
  readonly children: ReactNode
}

/**
 * A few options in the listbox's box, held still in the state key.
 *
 * @param props - The options.
 * @returns The sample.
 */
function ListSample({ children }: ListSampleProps): ReactElement {
  return (
    <div className="overflow-hidden rounded-[11px] border border-white/15 bg-neutral-950 p-1">
      {children}
    </div>
  )
}

/**
 * The states of the listbox, named. The two lists above show each of them as it is used; the key under them holds each
 * still beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Option at rest',
    description:
      'Every option is on the screen at once, with nothing opened: the list is the control. The one Tab stop is on a single option.',
    sample: (
      <ListSample>
        <OptionSample kind="check" label="Ember" pinned="rest" />
      </ListSample>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over an option: its surface gets lighter. A touch screen has no hover.',
    sample: (
      <ListSample>
        <OptionSample kind="check" label="Ember" pinned="hover" />
      </ListSample>
    ),
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'Tab into the list, then the arrow keys: a white outline stands inside the option that has the focus, whether or not it is chosen.',
    sample: (
      <ListSample>
        <OptionSample kind="check" label="Ember" pinned="focus" />
      </ListSample>
    ),
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'While a finger or a mouse button is down on an option, its surface is a step lighter still.',
    sample: (
      <ListSample>
        <OptionSample kind="check" label="Ember" pinned="press" />
      </ListSample>
    ),
  },
  {
    id: 'chosen',
    name: 'Chosen',
    description:
      'The chosen option has a lighter surface and a check, and says aria-selected. In the first list the focus alone chooses.',
    sample: (
      <ListSample>
        <OptionSample isSelected kind="check" label="Chime" pinned="selected" />
      </ListSample>
    ),
  },
  {
    id: 'chosen-and-focused',
    name: 'Chosen and focused',
    description:
      'The two marks add up: the lighter surface says what is chosen, the outline says where the keyboard is.',
    sample: (
      <ListSample>
        <OptionSample
          isSelected
          kind="check"
          label="Chime"
          pinned="selectedFocus"
        />
      </ListSample>
    ),
  },
  {
    id: 'several',
    name: 'Several chosen',
    description:
      'In a list of several choices every option has a box, and Space flips the focused one. The choice stays when the focus moves away.',
    sample: (
      <ListSample>
        <OptionSample
          isSelected
          kind="box"
          label="Mentions"
          pinned="selected"
        />
        <OptionSample kind="box" label="Replies" pinned="rest" />
        <OptionSample
          isSelected
          kind="box"
          label="Shared files"
          pinned="selected"
        />
      </ListSample>
    ),
  },
  {
    id: 'range',
    name: 'Range chosen',
    description:
      'Shift+Space, Ctrl+Shift+Home or End, or a press with Shift held, chooses every option between the last choice and the focus in one step.',
    sample: (
      <ListSample>
        <OptionSample isSelected kind="box" label="Replies" pinned="selected" />
        <OptionSample
          isSelected
          kind="box"
          label="Shared files"
          pinned="selected"
        />
        <OptionSample
          isSelected
          kind="box"
          label="Reminders"
          pinned="selectedFocus"
        />
      </ListSample>
    ),
  },
  {
    id: 'disabled',
    name: 'Option disabled',
    description:
      'An option that cannot be chosen is dim and says aria-disabled. The arrow keys still stop on it, so a keyboard reader learns that it exists and why it is off.',
    sample: (
      <ListSample>
        <OptionSample
          detail="Off"
          kind="check"
          label="Harp"
          pinned="disabled"
        />
      </ListSample>
    ),
  },
  {
    id: 'typeahead',
    name: 'Typeahead',
    description:
      'A typed letter moves the focus to the next option that starts with it. G lands on Gust; a second G would wrap to the next option that starts with G.',
    sample: (
      <ListSample>
        <OptionSample kind="check" label="Fern" pinned="rest" />
        <OptionSample kind="check" label="Gust" pinned="focus" />
      </ListSample>
    ),
  },
  {
    id: 'scrolling',
    name: 'Longer than the box',
    description:
      'Past about six options the list scrolls inside its own box, and the focus scrolls the option it lands on into view.',
    sample: (
      <div className="h-14 overflow-hidden rounded-[11px] border border-white/15 bg-neutral-950 p-1">
        <OptionSample kind="check" label="Lantern" pinned="rest" />
        <OptionSample kind="check" label="Marimba" pinned="rest" />
      </div>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live lists are. */
export const STATES_INTRO =
  'Every state of the listbox, held still and named. Use the two lists above to see each one as it happens.'
