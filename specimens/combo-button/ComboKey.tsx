import type { ReactElement } from 'react'

import { SpinnerIcon } from '../shared/form-icons.tsx'
import { CheckIcon, ChevronDownIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  COMBO_CONSEQUENCE_CLASS,
  COMBO_TITLE_CLASS,
  PINNED_HALF_CLASS,
  SAMPLE_ARROW_CLASS,
  SAMPLE_ITEM_CLASS,
  SAMPLE_ITEM_HIGHLIGHTED_CLASS,
  SAMPLE_MAIN_CLASS,
  SAMPLE_MENU_CLASS,
} from './combo-class-names.ts'
import { METHODS } from './publish-model.ts'

/** What {@link SampleCombo} draws. */
interface SampleComboProps {
  /** The words of the main half. */
  readonly label: string
  /** The look held on the main half. */
  readonly look: keyof typeof PINNED_HALF_CLASS
  /** Whether the main half shows a spinner before its words: the work runs. */
  readonly isBusy?: boolean
  /**
   * The look held on the arrow half; the main half's by default. The pointer and the keyboard are on one half at a time,
   * so the samples of hover, focus and press hold their look on the main half and leave the arrow half at rest.
   */
  readonly arrowLook?: keyof typeof PINNED_HALF_CLASS
}

/**
 * The combo button held still: the main half with its words and the arrow half with its chevron, both in one pinned
 * look. It is a picture inside the key, so nothing in it takes focus.
 *
 * {@link ComboKey} draws one for each look of the control.
 *
 * @param props - The main half's words, the look, whether it is busy and the look of the arrow half.
 * @returns The sample combo button.
 *
 * @example
 * ```tsx
 * <SampleCombo label="Publish now" look="hover" />
 * ```
 */
function SampleCombo({
  label,
  look,
  isBusy = false,
  arrowLook = look,
}: SampleComboProps): ReactElement {
  return (
    <div className="flex w-fit items-stretch">
      <span className={`${SAMPLE_MAIN_CLASS} ${PINNED_HALF_CLASS[look]}`}>
        {isBusy ? <SpinnerIcon className="size-4" isStill /> : null}
        {label}
      </span>
      <span className={`${SAMPLE_ARROW_CLASS} ${PINNED_HALF_CLASS[arrowLook]}`}>
        <ChevronDownIcon className="size-3.5" />
      </span>
    </div>
  )
}

/**
 * The menu held still and small: the three options, each with its title and its line, the first one checked and
 * optionally the second one with the pointer on it.
 *
 * {@link ComboKey} draws it for the two looks of the open menu.
 *
 * @param props - Whether the second option has the pointer on it.
 * @returns The sample menu.
 *
 * @example
 * ```tsx
 * <SampleMenu isSecondHighlighted />
 * ```
 */
function SampleMenu({
  isSecondHighlighted,
}: {
  readonly isSecondHighlighted: boolean
}): ReactElement {
  return (
    <div className={SAMPLE_MENU_CLASS}>
      {METHODS.map((method, index) => (
        <div
          className={
            isSecondHighlighted && index === 1
              ? SAMPLE_ITEM_HIGHLIGHTED_CLASS
              : SAMPLE_ITEM_CLASS
          }
          key={method.id}
        >
          <span className="inline-flex size-3 shrink-0 items-center justify-center">
            {index === 0 ? <CheckIcon className="size-3" /> : null}
          </span>
          <span>
            <span className={`${COMBO_TITLE_CLASS} text-xs`}>
              {method.title}
            </span>
            <span className={`${COMBO_CONSEQUENCE_CLASS} text-xs`}>
              {method.consequence}
            </span>
          </span>
        </div>
      ))}
    </div>
  )
}

/** The sentence under the States heading: what the key is of, and where the live control is. */
const STATES_INTRO =
  'Each look of the combo button, held still and named. The button above is the live one, and the switch under it makes the preview check fail so that the off look can be reached.'

/** The states of the combo button, named. The control is the real thing; here each look is held still. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'The main half says what one press does. The arrow half has its own name and opens the options.',
    sample: <SampleCombo label="Publish now" look="rest" />,
  },
  {
    id: 'open',
    name: 'Menu open',
    description:
      'Each option has a title and a line on what it will do to the post and to the readers. The one in force has a check.',
    sample: <SampleMenu isSecondHighlighted={false} />,
  },
  {
    id: 'highlighted',
    name: 'Option highlighted',
    description:
      'The arrow keys, a hovering mouse or a finger put the light on one option, with an inset ring so that it is not colour alone.',
    sample: <SampleMenu isSecondHighlighted />,
  },
  {
    id: 'chosen',
    name: 'Choice made',
    description:
      'The menu closes and the main half takes the chosen title. Nothing is published by choosing: the next press does it.',
    sample: <SampleCombo label="Publish tomorrow" look="rest" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'Under a mouse each half turns a step lighter on its own: the pointer is on one half, and the other stays as it was. A touch screen has no hover.',
    sample: <SampleCombo arrowLook="rest" label="Publish now" look="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on a half: a white ring stands off it. The arrow half opens with Enter, Space or the Down arrow key.',
    sample: <SampleCombo arrowLook="rest" label="Publish now" look="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'While a half is held down it is darker than it is under a mouse, with or without reduced motion.',
    sample: <SampleCombo arrowLook="rest" label="Publish now" look="press" />,
  },
  {
    id: 'working',
    name: 'Working',
    description:
      "The main half takes the work's word and a spinner, and both halves ignore a press until it ends.",
    sample: <SampleCombo isBusy label="Publishing" look="rest" />,
  },
  {
    id: 'off',
    name: 'Off by a failed check',
    description:
      'Both halves go dim and flat together and stay on the keyboard path. A line beside them says why, and the switch above puts it right.',
    sample: <SampleCombo label="Publish now" look="off" />,
  },
]

/**
 * The key of the combo button's states, named, under the page's post.
 *
 * {@link PublishCombo} draws it at the end of the page.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <ComboKey />
 * ```
 */
export function ComboKey(): ReactElement {
  return <StateKeyList intro={STATES_INTRO} states={NAMED_STATES} />
}
