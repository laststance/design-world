import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_FIELD_CLASS,
  SAMPLE_FOCUSED_FIELD_CLASS,
  SAMPLE_HINT_DIM_CLASS,
  SAMPLE_HINT_PRESSED_CLASS,
  SAMPLE_HINT_READY_CLASS,
  SAMPLE_PLACEHOLDER_CLASS,
  SAMPLE_RESULT_CLASS,
} from './centered-class-names.ts'

/** What {@link SampleField} draws. */
interface SampleFieldProps {
  /** What the field holds; none shows the placeholder. */
  readonly text?: string
  /** Whether the keyboard is on the field. */
  readonly isFocused?: boolean
  /** How the hint looks: dim while the field is empty, ready once it holds text, pressed under a finger. */
  readonly hint: 'dim' | 'ready' | 'pressed'
}

/** The look of each hint, by the name a sample gives it. */
const HINT_CLASS_OF = {
  dim: SAMPLE_HINT_DIM_CLASS,
  ready: SAMPLE_HINT_READY_CLASS,
  pressed: SAMPLE_HINT_PRESSED_CLASS,
} as const

/**
 * Draws the field held still in one state for the key. It is a picture, so it holds nothing that takes focus.
 *
 * @param props - The text, the focus and the hint.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <SampleField hint="ready" text="soil" />
 * ```
 */
function SampleField({
  text,
  isFocused = false,
  hint,
}: SampleFieldProps): ReactElement {
  return (
    <div
      className={isFocused ? SAMPLE_FOCUSED_FIELD_CLASS : SAMPLE_FIELD_CLASS}
    >
      {text === undefined ? (
        <span className={SAMPLE_PLACEHOLDER_CLASS}>Search</span>
      ) : (
        text
      )}
      <span className={HINT_CLASS_OF[hint]}>Enter</span>
    </div>
  )
}

/** The states of the field that a reader reaches only by acting, each held still and named. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'empty',
    name: 'Empty',
    description:
      'The placeholder shows, and the Enter hint is dim: there is nothing to submit yet.',
    sample: <SampleField hint="dim" />,
  },
  {
    id: 'focused',
    name: 'Focused',
    description:
      'A blue border and the white ring on the field. The blurred page behind stays out of the way.',
    sample: <SampleField hint="dim" isFocused />,
  },
  {
    id: 'typing',
    name: 'Typing',
    description:
      'Once the field holds text the hint turns brighter: Enter, or a press on the hint, will search.',
    sample: <SampleField hint="ready" isFocused text="soil" />,
  },
  {
    id: 'pressed',
    name: 'Hint pressed',
    description:
      'The hint is a button: a press darkens it and its word gives a little, and it submits like Enter.',
    sample: <SampleField hint="pressed" isFocused text="soil" />,
  },
  {
    id: 'submitted',
    name: 'Submitted',
    description:
      'A line under the field says how many pages matched, and the pages are listed. It is read out as it appears.',
    sample: (
      <div>
        <SampleField hint="ready" text="soil" />
        <p className={SAMPLE_RESULT_CLASS}>1 page matches soil.</p>
      </div>
    ),
  },
]

/**
 * The key of the centred Search field specimen: each state a reader reaches only by typing, focusing or submitting, held
 * still and named. Each sample is a picture, with nothing in it that takes focus.
 *
 * Drawn under the stage by {@link CenteredField}.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <CenteredStateKey />
 * ```
 */
export function CenteredStateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Each look the field takes, held still. The live field above is the real thing."
      states={NAMED_STATES}
    />
  )
}
