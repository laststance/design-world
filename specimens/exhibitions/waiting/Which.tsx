import { useId, useState } from 'react'
import type { ReactElement } from 'react'

import { CheckMark } from '../shared/CheckMark.tsx'
import { PANEL, SENTENCE } from '../shared/class-names.ts'

import { fittingWait, WAIT_LENGTHS, WAIT_SUBJECTS } from './which-wait.ts'
import type { WaitLengthId, WaitSubjectId } from './which-wait.ts'

/** What a group of choices is given: its question, its choices, which one is chosen, and what a choice does. */
interface ChoiceGroupProps<Id extends string> {
  /** The question the group answers. */
  readonly question: string
  readonly choices: readonly { readonly id: Id; readonly label: string }[]
  readonly chosen: Id
  readonly onChoose: (id: Id) => void
}

/**
 * One question with its answers as toggle buttons, one pressed at a time. Each answer is a control of at least 44px on
 * a touch screen, and the pressed one shows a check as well as its shade, so that the state is never the colour alone.
 *
 * @param props - The question and its answers.
 * @returns The group.
 */
function ChoiceGroup<Id extends string>({
  question,
  choices,
  chosen,
  onChoose,
}: ChoiceGroupProps<Id>): ReactElement {
  const questionId = useId()
  return (
    <div aria-labelledby={questionId} role="group">
      <p
        className="mb-2 text-[16px] font-medium text-[var(--fg)]"
        id={questionId}
      >
        {question}
      </p>
      <div className="flex flex-col gap-2">
        {choices.map((choice) => (
          <button
            aria-pressed={choice.id === chosen}
            className="pill choice"
            key={choice.id}
            onClick={() => {
              onChoose(choice.id)
            }}
            type="button"
          >
            <CheckMark isOn={choice.id === chosen} />
            {choice.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * "Which one fits this wait?": two questions, what the reader is waiting for and for how long, and the way to wait that
 * fits, with the reason. The rules are {@link fittingWait}'s, which follow the limits of Nielsen Norman Group's articles on
 * response times, progress indicators and skeleton screens.
 *
 * Operable by mouse, keyboard and touch: every answer is a toggle button, and the answer to the question is a live
 * region, so that a screen reader hears it change. It never moves.
 *
 * Rendered by `pages/exhibitions/_PieceWithHost.astro` through the piece host, for the piece
 * `five-ways-to-wait--which`.
 *
 * @returns The piece.
 *
 * @example
 * ```tsx
 * <Which />
 * ```
 */
export default function Which(): ReactElement {
  const [subject, setSubject] = useState<WaitSubjectId>('page')
  const [length, setLength] = useState<WaitLengthId>('short')
  const fit = fittingWait(subject, length)
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr_1fr]" data-piece="which">
      <ChoiceGroup
        chosen={subject}
        choices={WAIT_SUBJECTS}
        onChoose={setSubject}
        question="What is the reader waiting for?"
      />
      <ChoiceGroup
        chosen={length}
        choices={WAIT_LENGTHS}
        onChoose={setLength}
        question="How long does the wait last?"
      />
      <div className={`${PANEL} self-start`}>
        <p className="text-[14px] text-[var(--fg-2)]">
          The way to wait that fits
        </p>
        <p className="mt-2" data-fit={fit.id} role="status">
          <span className="block text-[26px] font-medium leading-tight text-[var(--fg)]">
            {fit.name}
          </span>
          <span className={`${SENTENCE} mt-3 block`}>{fit.reason}</span>
        </p>
      </div>
    </div>
  )
}
