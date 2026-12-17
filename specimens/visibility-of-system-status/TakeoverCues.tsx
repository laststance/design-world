import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import {
  AVATAR_CLASS,
  BANNER_CLASS,
  BANNER_WORDS_CLASS,
  CANCEL_CLASS,
  CANCEL_INSIDE_CLASS,
  CHIP_CLASS,
  STRIP_CLASS,
} from './takeover-class-names.ts'
import type { CueWords } from './takeover-model.ts'

/** What {@link AgentBanner} draws. */
interface AgentBannerProps {
  /** What the cues say now. */
  readonly words: CueWords
  /** What a press on Cancel does; none for a picture on the state key. */
  readonly onCancel?: () => void
}

/**
 * The bar at the top of the window, which the browser owns and the page cannot style: one sentence that says who is in
 * charge, and Cancel. Cancel is dimmed once the assistant is not working, and it still takes the keyboard. On the state
 * key it is a picture of a button, drawn by the same classes and the same disabled mark as the live one, so that a
 * picture of a state cannot drift from the job in that state (the key's Agent finished drew Cancel bright, #985).
 *
 * The take-over specimen draws it with a live Cancel and its state key with a pinned one.
 *
 * @param props - The words and the press.
 * @returns The bar.
 *
 * @example
 * ```tsx
 * <AgentBanner onCancel={() => dispatch({ type: 'cancel' })} words={cueWordsOf(state)} />
 * ```
 */
export function AgentBanner({
  words,
  onCancel,
}: AgentBannerProps): ReactElement {
  return (
    <div className={BANNER_CLASS}>
      <p className={BANNER_WORDS_CLASS}>{words.banner}</p>
      {/* A picture of the button stands on the state key, where nothing may take focus */}
      {onCancel === undefined ? (
        <span
          className={CANCEL_CLASS}
          data-disabled={words.isAgentWorking ? undefined : ''}
        >
          <span className={CANCEL_INSIDE_CLASS}>Cancel</span>
        </span>
      ) : (
        <Button
          className={CANCEL_CLASS}
          data-specimen-start=""
          disabled={!words.isAgentWorking}
          focusableWhenDisabled
          onClick={onCancel}
        >
          <span className={CANCEL_INSIDE_CLASS}>Cancel</span>
        </Button>
      )}
    </div>
  )
}

/** What {@link StepChip} draws. */
interface StepChipProps {
  /** What the cues say now. */
  readonly words: CueWords
  /** Whether a band of light crosses the label: while the assistant works and the clock runs, where motion is welcome. */
  readonly isMoving: boolean
}

/**
 * The label in the tab strip: a drawn avatar and the current step in a verb phrase, cut at the strip's border when it is
 * too long. The label is a polite live region, so each step is said once as it begins.
 *
 * The take-over specimen draws it in a row of its own above the page, and its state key draws pinned ones.
 *
 * @param props - The words and whether the label moves.
 * @returns The strip with its label.
 *
 * @example
 * ```tsx
 * <StepChip isMoving words={cueWordsOf(state)} />
 * ```
 */
export function StepChip({ words, isMoving }: StepChipProps): ReactElement {
  return (
    <div className={STRIP_CLASS}>
      <div className={CHIP_CLASS}>
        <span aria-hidden="true" className={AVATAR_CLASS}>
          T
        </span>
        <span
          className="status-shimmer min-w-0 truncate"
          data-moving={isMoving}
          role="status"
        >
          {words.chip}
        </span>
      </div>
    </div>
  )
}

/**
 * The pointer's arrow, drawn: a small white arrow with a dark outline, as the hint's sample stands beside it.
 *
 * The state key's hint sample draws it.
 *
 * @returns The arrow.
 *
 * @example
 * ```tsx
 * <PointerArrow />
 * ```
 */
export function PointerArrow(): ReactElement {
  return (
    <svg aria-hidden="true" height="20" viewBox="0 0 16 20" width="16">
      <path
        d="M2 1.5v14l3.6-3.2 2.4 5.2 2.2-1-2.4-5.1h4.9z"
        fill="#ffffff"
        stroke="#111827"
        strokeLinejoin="round"
        strokeWidth="1.2"
      />
    </svg>
  )
}
