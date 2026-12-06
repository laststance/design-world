import { memo } from 'react'
import type { ReactElement, ReactNode } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { STUDY_SECONDS, countdownText } from './chunking-model.ts'
import {
  MARK_VERDICT_CLASS,
  PINNED_BUTTON_CLASS,
  SAMPLE_BOX_CLASS,
  SAMPLE_BUTTON_CLASS,
  SAMPLE_CODE_CLASS,
  SAMPLE_FIELD_CLASS,
  SAMPLE_MARK_CELL_CLASS,
  SAMPLE_MARK_ROW_CLASS,
  SAMPLE_PLACEHOLDER_CLASS,
} from './class-names.ts'
import { VerdictIcon } from './Marks.tsx'

/** What {@link SampleBox} draws. */
interface SampleBoxProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** What stands in the box. */
  readonly children: ReactNode
}

/**
 * A little stage pinned in one state, for the state key: a box with whatever the state puts on it. It is a picture, so it
 * holds nothing that takes focus.
 *
 * @param props - The sample's id and what stands in it.
 * @returns The sample box.
 */
function SampleBox({ id, children }: SampleBoxProps): ReactElement {
  return (
    <span className={SAMPLE_BOX_CLASS} data-sample={id}>
      {children}
    </span>
  )
}

/**
 * A button of the specimen pinned in one look, for the state key.
 *
 * @param props - The sample's id, the button's words and the pinned look: a key of {@link PINNED_BUTTON_CLASS}.
 * @returns The sample button.
 */
function SampleButton({
  id,
  words,
  pinned,
}: {
  readonly id: string
  readonly words: string
  readonly pinned: keyof typeof PINNED_BUTTON_CLASS
}): ReactElement {
  return (
    <span
      className={`${SAMPLE_BUTTON_CLASS} ${PINNED_BUTTON_CLASS[pinned]}`}
      data-sample={id}
    >
      {words}
    </span>
  )
}

/** A made-up code the samples show: three groups of four. */
const SAMPLE_GROUPS: readonly string[] = ['4072', '8193', '6524']

/** The digits of the sample of the marked state: what the code had, what was typed, and whether each was right. */
const SAMPLE_MARKS = [
  { expected: '4', typed: '4', verdict: 'right' },
  { expected: '0', typed: '0', verdict: 'right' },
  { expected: '7', typed: '1', verdict: 'wrong' },
  { expected: '2', typed: '2', verdict: 'right' },
] as const

/**
 * The states of the specimen, named. The trial above shows each of them as it happens; here each is held still beside its
 * name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'ready',
    name: 'Ready',
    description:
      'The code is not on screen. The page says which trial is next and how it is shown, and Show the code is white.',
    sample: (
      <SampleBox id="ready">
        <span>Trial 2 of 4</span>
        <span className={SAMPLE_PLACEHOLDER_CLASS}>Not shown yet</span>
        <SampleButton id="ready-button" pinned="rest" words="Show the code" />
      </SampleBox>
    ),
  },
  {
    id: 'studying',
    name: 'Studying',
    description: `The code is on screen for ${STUDY_SECONDS} seconds, as one run or in groups of four. A text countdown counts down and Hide now ends it early.`,
    sample: (
      <SampleBox id="studying">
        <span className={SAMPLE_CODE_CLASS}>
          {SAMPLE_GROUPS.map((group) => (
            <span key={group}>{group}</span>
          ))}
        </span>
        <span>{countdownText(4)}</span>
      </SampleBox>
    ),
  },
  {
    id: 'recalling',
    name: 'Recalling',
    description:
      'The code is gone and a dashed box stands where it was. The field takes the focus, and Check is dashed and dim until a digit is typed.',
    sample: (
      <SampleBox id="recalling">
        <span className={SAMPLE_PLACEHOLDER_CLASS}>Hidden</span>
        <span className={SAMPLE_FIELD_CLASS}>4072 81</span>
      </SampleBox>
    ),
  },
  {
    id: 'marked',
    name: 'Marked',
    description:
      'Each digit you typed sits under the code with a check for right in place or a cross for wrong or missing. The page counts the checks.',
    sample: (
      <SampleBox id="marked">
        <span className={SAMPLE_MARK_ROW_CLASS}>
          {SAMPLE_MARKS.map((mark, position) => (
            <span
              className={`${SAMPLE_MARK_CELL_CLASS} bg-white/10 text-neutral-50`}
              // Each place of the code has one cell, so the place is the key
              key={position}
            >
              {mark.expected}
            </span>
          ))}
        </span>
        <span className={SAMPLE_MARK_ROW_CLASS}>
          {SAMPLE_MARKS.map((mark, position) => (
            <span
              className={`${SAMPLE_MARK_CELL_CLASS} ${MARK_VERDICT_CLASS[mark.verdict]}`}
              key={position}
            >
              <span>{mark.typed}</span>
              <VerdictIcon verdict={mark.verdict} />
            </span>
          ))}
        </span>
      </SampleBox>
    ),
  },
  {
    id: 'finished',
    name: 'Finished',
    description:
      'All four trials are scored. The summary compares the two forms by what you got right, and says nothing about anyone else.',
    sample: (
      <SampleBox id="finished">
        <span>One run</span>
        <span>Groups of four</span>
        <span>Your own counts</span>
      </SampleBox>
    ),
  },
  {
    id: 'reset',
    name: 'Reset',
    description:
      'Reset clears every try and draws new codes. The summary says Nothing scored yet until Show the code is pressed.',
    sample: (
      <SampleBox id="reset">
        <span>Nothing</span>
        <span>scored yet</span>
      </SampleBox>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a button: it turns brighter. A touch screen has no hover.',
    sample: <SampleButton id="hover" pinned="hover" words="Check" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on a button, on the field or on the summary: a white outline stands off its edge.',
    sample: <SampleButton id="focus" pinned="focus" words="Check" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on a button: it turns darker for as long as it is held.',
    sample: <SampleButton id="press" pinned="press" words="Check" />,
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'While the field holds no digit, Check turns dashed and dim. It keeps its place in the tab order, and pressing it does nothing.',
    sample: <SampleButton id="disabled" pinned="disabled" words="Check" />,
  },
]

/**
 * The key of the specimen's states: a list with a pinned sample of each state beside its name and a sentence. The trial
 * above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a keystroke or a tick re-renders the page on its own and
 * leaves the key alone. The specimen draws it under the trial and the summary.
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
      intro="Every state of the specimen, held still and named. Press Show the code above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
