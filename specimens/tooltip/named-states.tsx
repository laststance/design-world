import type { ReactElement, ReactNode } from 'react'

import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  EDGE_BUTTON_SHAPE_CLASS,
  ICON_BUTTON_SHAPE_CLASS,
  PINNED_ICON_BUTTON_CLASS,
  PINNED_TOOLTIP_CLASS,
} from './class-names.ts'
import { Glyph } from './Glyph.tsx'

/** What {@link Sample} draws. */
interface SampleProps {
  /** The pinned look of the button: a key of {@link PINNED_ICON_BUTTON_CLASS}. */
  readonly pinned: keyof typeof PINNED_ICON_BUTTON_CLASS
  /** The words of the tooltip drawn beside the button; none where the state shows no tooltip. */
  readonly tip?: string
  /** Whether the tooltip stands below the button, as it does after a flip. */
  readonly isBelow?: boolean
  /** Whether the button is a text button (Archive, Trash) and not an icon button. */
  readonly isText?: boolean
  /** What the button draws: a letter. */
  readonly children: ReactNode
}

/**
 * A button pinned in one state, with its tooltip where the state has one: the same classes as the real button, with
 * the state held on by plain classes or by the same attribute instead of by the pointer or the keyboard.
 *
 * @param props - The pinned look, the attributes, the tooltip's words and the glyph.
 * @returns The sample.
 */
function Sample({
  pinned,
  tip,
  isBelow = false,
  isText = false,
  children,
}: SampleProps): ReactElement {
  const tooltip =
    tip === undefined ? null : <p className={PINNED_TOOLTIP_CLASS}>{tip}</p>
  return (
    <div className="flex flex-col items-start gap-2">
      {isBelow ? null : tooltip}
      <span
        className={`${isText ? EDGE_BUTTON_SHAPE_CLASS : ICON_BUTTON_SHAPE_CLASS} ${PINNED_ICON_BUTTON_CLASS[pinned]}`}
      >
        {children}
      </span>
      {isBelow ? tooltip : null}
    </div>
  )
}

/**
 * The states of the tooltip, named. The toolbar shows each of them as it is used; the key under it holds each still
 * beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'An icon button with no text of its own and nothing around it. Its name is in its accessible name.',
    sample: (
      <Sample pinned="rest">
        <Glyph id="bold" />
      </Sample>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer rests on the button for about a third of a second: the tooltip appears above it. Moving away hides it.',
    sample: (
      <Sample pinned="hover" tip="Bold (Ctrl+B)">
        <Glyph id="bold" />
      </Sample>
    ),
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'Tab onto the button: a white outline and the tooltip at once, with no delay. The focus stays on the button.',
    sample: (
      <Sample pinned="focus" tip="Bold (Ctrl+B)">
        <Glyph id="bold" />
      </Sample>
    ),
  },
  {
    id: 'dismissed',
    name: 'Dismissed with Escape',
    description:
      'Escape hides the tooltip and leaves the focus where it was, so the button can still be pressed.',
    sample: (
      <Sample pinned="focus">
        <Glyph id="bold" />
      </Sample>
    ),
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'Pressing the button does its job and hides the tooltip at once, so it never covers the result.',
    sample: (
      <Sample pinned="press">
        <Glyph id="bold" />
      </Sample>
    ),
  },
  {
    id: 'on',
    name: 'On',
    description:
      'A toggle that is on is filled and says aria-pressed. The tooltip is the same words as when it is off.',
    sample: (
      <Sample pinned="on">
        <Glyph id="bold" />
      </Sample>
    ),
  },
  {
    id: 'disabled',
    name: 'Off, with a reason',
    description:
      'A button that cannot be used yet stays focusable (aria-disabled), so its tooltip can say why. A real disabled button shows no tooltip at all.',
    sample: (
      <Sample pinned="off" tip="Share is off until the note is saved">
        <Glyph id="share" />
      </Sample>
    ),
  },
  {
    id: 'flipped',
    name: 'Flipped at an edge',
    description:
      'Where there is no room above, the tooltip opens below the button instead. It never leaves its box.',
    sample: (
      <Sample isBelow isText pinned="hover" tip="Move the note to the archive">
        Archive
      </Sample>
    ),
  },
  {
    id: 'touch',
    name: 'Touch',
    description:
      'A tap does the job and shows no tooltip, because a finger does not hover. The status line says in words what the tap did.',
    sample: (
      <Sample pinned="press">
        <Glyph id="bold" />
      </Sample>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the tooltip, held still and named. Use the toolbar above to see each one as it happens.'
