import { memo } from 'react'
import type { ReactElement } from 'react'

import { ErrorIcon } from '../shared/form-icons.tsx'
import { CheckIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { SegmentedSpinner } from './SegmentedSpinner.tsx'
import {
  FAILED_MARK_CLASS,
  PINNED_BUTTON_CLASS,
  SAMPLE_BUTTON_CLASS,
  SAMPLE_LINE_CLASS,
  SENT_MARK_CLASS,
  SPINNER_STILL_CLASS,
} from './sending-class-names.ts'
import { SEND_WORDS } from './sending-model.ts'

/**
 * One pinned sample: a button in the look of a state, never a control, so that Tab cannot land on a picture that
 * already looks pressed or focused, and the line that belongs under it.
 *
 * @param props - The look to hold, the words on the button, and the line under it.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <Sample look={PINNED_BUTTON_CLASS.ready} words="Place order" />
 * ```
 */
function Sample({
  look,
  words,
  line,
}: {
  readonly look: string
  readonly words: string
  readonly line?: ReactElement
}): ReactElement {
  return (
    <div>
      <span className={`${SAMPLE_BUTTON_CLASS} ${look}`}>{words}</span>
      {/* A line stands under the button only in the states that have one */}
      {line === undefined ? null : <p className={SAMPLE_LINE_CLASS}>{line}</p>}
    </div>
  )
}

/** The states of the order form, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'ready',
    name: 'Ready',
    description:
      'The button is lit and waits for a press. Nothing stands under it yet.',
    sample: (
      <Sample
        look={PINNED_BUTTON_CLASS.ready}
        words={SEND_WORDS.ready.button}
      />
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description: 'Under a pointer the button turns a shade lighter.',
    sample: (
      <Sample
        look={PINNED_BUTTON_CLASS.hover}
        words={SEND_WORDS.ready.button}
      />
    ),
  },
  {
    id: 'focus',
    name: 'Focus',
    description: 'A white ring stands off the button for the keyboard.',
    sample: (
      <Sample
        look={PINNED_BUTTON_CLASS.focus}
        words={SEND_WORDS.ready.button}
      />
    ),
  },
  {
    id: 'press',
    name: 'Press',
    description: 'The button darkens and its words give a little while held.',
    sample: (
      <Sample
        look={PINNED_BUTTON_CLASS.press}
        words={SEND_WORDS.ready.button}
      />
    ),
  },
  {
    id: 'sending',
    name: 'Sending',
    description:
      'The button keeps its words but is dimmed and takes no press. A spinner and a sentence under its end say what is being sent.',
    sample: (
      <Sample
        line={
          <>
            <SegmentedSpinner className={SPINNER_STILL_CLASS} />
            <span>{SEND_WORDS.sending.line}</span>
          </>
        }
        look={PINNED_BUTTON_CLASS.dimmed}
        words={SEND_WORDS.sending.button}
      />
    ),
  },
  {
    id: 'sent',
    name: 'Sent',
    description:
      'The button says the order is placed and stays off. The line says it in words, with a tick.',
    sample: (
      <Sample
        line={
          <>
            <CheckIcon className={SENT_MARK_CLASS} />
            <span>{SEND_WORDS.sent.line}</span>
          </>
        }
        look={PINNED_BUTTON_CLASS.dimmed}
        words={SEND_WORDS.sent.button}
      />
    ),
  },
  {
    id: 'failed',
    name: 'Failed',
    description:
      'The button is lit again as Try again. The line says in words that nothing was charged, with a cross.',
    sample: (
      <Sample
        line={
          <>
            <ErrorIcon className={FAILED_MARK_CLASS} />
            <span>{SEND_WORDS.failed.line}</span>
          </>
        }
        look={PINNED_BUTTON_CLASS.ready}
        words={SEND_WORDS.failed.button}
      />
    ),
  },
]

/**
 * The key of the order form's states, held still and named. The live form above is the real thing; this is the page
 * naming what each look is. A sample turns nothing: the spinner stands still in it.
 *
 * The specimen draws it under the controls. It never changes, so it is memoised.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <SendingKey />
 * ```
 */
export const SendingKey = memo(function SendingKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every look of the order button and its line, held still and named. Press Place order above to watch the send, and choose Send fails first to see the last one."
      layout="stacked"
      states={NAMED_STATES}
    />
  )
})
