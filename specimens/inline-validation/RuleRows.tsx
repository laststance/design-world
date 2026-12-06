import type { ReactElement } from 'react'

import {
  RULE_MARK_CLASS,
  RULE_ROW_CLASS,
  RULE_WORDS_CLASS,
  SYMBOLS_CLASS,
} from './class-names.ts'
import { ALLOWED_SYMBOLS, RULES } from './password-rules.ts'
import type { RuleId, RuleStatus } from './password-rules.ts'

/** What the words that a screen reader hears after each rule are, by status. */
const HIDDEN_WORDS: Record<RuleStatus, string> = {
  met: 'Met.',
  pending: 'Not met yet.',
  failed: 'Not met.',
}

/** What {@link RuleMark} draws. */
interface RuleMarkProps {
  /** Where the rule stands. */
  readonly status: RuleStatus
}

/**
 * The mark in front of a rule, drawn so that its shape tells the status as well as its colour: an empty ring while the rule
 * waits, a filled disc with a tick when it is met, and a disc with a cross once it failed. It is hidden from assistive
 * technology, because the words after the rule say the same.
 *
 * {@link RuleRows} draws one for each row of the live list and of the key's samples.
 *
 * @param props - The status to draw.
 * @returns The mark.
 *
 * @example
 * ```tsx
 * <RuleMark status="met" />
 * ```
 */
function RuleMark({ status }: RuleMarkProps): ReactElement {
  // A rule that is met: a filled disc with a tick
  if (status === 'met') {
    return (
      <svg
        aria-hidden="true"
        className={`${RULE_MARK_CLASS} text-emerald-300`}
        fill="none"
        viewBox="0 0 20 20"
      >
        <circle cx="10" cy="10" fill="currentColor" r="9" />
        <path
          d="M6 10.4l2.8 2.8L14.2 7.6"
          stroke="#022c22"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
    )
  }
  // A rule that failed: a rose disc with a cross
  if (status === 'failed') {
    return (
      <svg
        aria-hidden="true"
        className={`${RULE_MARK_CLASS} text-rose-300`}
        fill="none"
        viewBox="0 0 20 20"
      >
        <circle cx="10" cy="10" fill="currentColor" r="9" />
        <path
          d="M7 7l6 6M13 7l-6 6"
          stroke="#4c0519"
          strokeLinecap="round"
          strokeWidth="2"
        />
      </svg>
    )
  }
  // A rule that waits: an empty ring
  return (
    <svg
      aria-hidden="true"
      className={`${RULE_MARK_CLASS} text-neutral-400`}
      fill="none"
      viewBox="0 0 20 20"
    >
      <circle
        cx="10"
        cy="10"
        r="8.25"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  )
}

/** What {@link RuleRows} draws. */
interface RuleRowsProps {
  /** Where each rule stands. */
  readonly statuses: Readonly<Record<RuleId, RuleStatus>>
}

/**
 * The rows of the list of rules: the mark, the rule's words (the third one also lists the allowed symbols) and hidden
 * words that say met or not met. The caller puts them in a list, which is the box's description when it is live and a
 * picture when it is a sample of the key.
 *
 * The live checklist and each pinned sample of the key draw their rows with it, so that the two cannot drift apart.
 *
 * @param props - The status of each rule.
 * @returns The rows.
 *
 * @example
 * ```tsx
 * <ul>
 *   <RuleRows statuses={{ length: 'met', mix: 'pending', characters: 'met' }} />
 * </ul>
 * ```
 */
export function RuleRows({ statuses }: RuleRowsProps): ReactElement {
  return (
    <>
      {RULES.map((rule) => (
        <li
          className={RULE_ROW_CLASS}
          data-rule={rule.id}
          data-status={statuses[rule.id]}
          key={rule.id}
        >
          <RuleMark status={statuses[rule.id]} />
          <span className={RULE_WORDS_CLASS[statuses[rule.id]]}>
            {rule.words}
            {/* Only the third rule names the symbols, so that nobody has to guess which are allowed */}
            {rule.id === 'characters' ? (
              <>
                {' '}
                <span className={SYMBOLS_CLASS}>
                  {Array.from(ALLOWED_SYMBOLS).join(' ')}
                </span>
              </>
            ) : null}
          </span>
          <span className="sr-only">{HIDDEN_WORDS[statuses[rule.id]]}</span>
        </li>
      ))}
    </>
  )
}
