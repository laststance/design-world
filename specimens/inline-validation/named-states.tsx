import type { ReactElement } from 'react'

import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  RULE_LIST_CLASS,
  SAMPLE_BOX_CLASS,
  SAMPLE_EYE_CLASS,
} from './class-names.ts'
import { EyeIcon } from './EyeIcon.tsx'
import { metRules, ruleStatuses } from './password-rules.ts'
import { RuleRows } from './RuleRows.tsx'

/**
 * The character a masked box shows for each character of its value: the bullet the browsers draw in the live box, in
 * the box's own face (Albert Sans at 14px, 6.2px apart and about 3.5px across in Chromium, Firefox and WebKit alike), so
 * that a pinned mask is the live one.
 */
const MASK_CHARACTER = '\u2022'

/** What {@link PasswordSample} draws. */
interface PasswordSampleProps {
  /** What the box holds: dots when it is masked, these words when it is revealed. */
  readonly value: string
  /** Whether the box shows its characters. */
  readonly isRevealed?: boolean
  /** Whether the rules that are not met show as failed. */
  readonly showFailures?: boolean
}

/**
 * What stands in a pinned box: a word for an empty box, one bullet for each character of a masked one and the
 * characters of a revealed one.
 *
 * @param props - The value and whether it shows.
 * @returns The part of the box that holds the value.
 *
 * @example
 * ```tsx
 * <SampleValue isRevealed={false} value="alder2026" />
 * ```
 */
function SampleValue({
  value,
  isRevealed,
}: Pick<PasswordSampleProps, 'value' | 'isRevealed'>): ReactElement {
  // An empty box shows a word where the dots would be
  if (value === '') {
    return <span className="text-neutral-400">Empty</span>
  }
  // A revealed box shows its characters
  if (isRevealed === true) {
    return <span>{value}</span>
  }
  // A masked box shows one bullet for each character, so that the dots and the length rule tell the same count
  return (
    <span aria-hidden="true">
      {MASK_CHARACTER.repeat(Array.from(value).length)}
    </span>
  )
}

/**
 * A password box pinned in one state, with its rules under it. It holds no control, so it takes no focus; the key hides
 * it from assistive technology. The rows come from the same part as the live list, so the two cannot drift apart.
 *
 * The state key below calls it once for each state.
 *
 * @param props - The value, whether it shows and whether failures show.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <PasswordSample value="alder2026" />
 * ```
 */
function PasswordSample({
  value,
  isRevealed = false,
  showFailures = false,
}: PasswordSampleProps): ReactElement {
  const statuses = ruleStatuses(metRules(value), showFailures)
  const hasFailure = Object.values(statuses).includes('failed')
  return (
    <div className="grid gap-2">
      <div className={SAMPLE_BOX_CLASS[hasFailure ? 'failed' : 'rest']}>
        <SampleValue isRevealed={isRevealed} value={value} />
        <span aria-hidden="true" className={SAMPLE_EYE_CLASS}>
          <EyeIcon className="size-6" isStruck={!isRevealed} />
        </span>
      </div>
      <ul className={RULE_LIST_CLASS}>
        <RuleRows statuses={statuses} />
      </ul>
    </div>
  )
}

/**
 * The states of the password checklist, named. The card above shows each of them as it is used; the key under it holds
 * each pinned beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'empty',
    name: 'Empty',
    description:
      'Nothing typed yet: every rule waits with an empty ring. The rules are written before the reader starts, so nobody guesses.',
    sample: <PasswordSample value="" />,
  },
  {
    id: 'partly-met',
    name: 'Partly met',
    description:
      'The reader is typing. Each rule that the value meets switches on at once with a tick, and the rest wait, never red while the reader is still typing.',
    sample: <PasswordSample value="alder" />,
  },
  {
    id: 'all-met',
    name: 'All met',
    description:
      'Every rule has its tick, and the status line says so once. The words "Met" are there for a screen reader, so a tick is not the only sign.',
    sample: <PasswordSample value="alder2026" />,
  },
  {
    id: 'failed',
    name: 'Left with a failure',
    description:
      'Once the reader leaves the box, or tries to send it, each rule not met turns to a cross with rose words. The box takes the rose edge.',
    sample: <PasswordSample showFailures value="alder" />,
  },
  {
    id: 'revealed',
    name: 'Revealed',
    description:
      'The other samples are masked: dots and a struck-through eye. A press on the eye shows the characters and opens it. It is a button with a name and a pressed state, and the focus stays in the box.',
    sample: <PasswordSample isRevealed value="alder2026" />,
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the checklist, held still and named. Use the card above to see each one as it happens.'
