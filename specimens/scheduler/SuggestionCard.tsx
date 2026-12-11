import { useEffect, useEffectEvent } from 'react'
import type { ReactElement } from 'react'

import {
  SCHEDULER_ANSWER_CLASS,
  SCHEDULER_CARD_CLASS,
  SCHEDULER_CLOSE_CLASS,
} from './class-names.ts'
import type { SuggestionPhase } from './scheduler-model.ts'

/** What {@link SuggestionCard} draws. */
interface SuggestionCardProps {
  /** Where the card is: offered, answered with Yes, or put away (then it draws nothing). */
  readonly phase: SuggestionPhase
  /** Called when the reader answers Yes. */
  readonly onYes: () => void
  /** Called when the reader puts the card away: No, the close button, Stop or Escape. */
  readonly onPutAway: () => void
}

/**
 * A small glass card at the lower right that offers an action with two plain answers and a close button, instead of only
 * informing: "Shall I play some quiet music?", Yes and No. It is a named region with a live sentence; Yes turns it into a
 * line that says what is playing, with a Stop button; No, Stop, the close button and Escape (pressed anywhere in the
 * specimen, since the card is an overlay of it) put it away. The page behind keeps its own scroll room while the card is
 * on the screen.
 *
 * The specimen draws it over the board.
 *
 * @param props - The phase and the two handlers.
 * @returns The card, or nothing once it is put away.
 *
 * @example
 * ```tsx
 * <SuggestionCard onPutAway={putAway} onYes={play} phase="offered" />
 * ```
 */
export function SuggestionCard({
  phase,
  onYes,
  onPutAway,
}: SuggestionCardProps): ReactElement | null {
  // Escape anywhere puts an open card away first; the next Escape leaves the specimen, as for any overlay of it
  const putAwayOnEscape = useEffectEvent((event: KeyboardEvent) => {
    // Only Escape puts the card away
    if (event.key === 'Escape') {
      onPutAway()
    }
  })
  const isOnScreen = phase !== 'dismissed'
  useEffect(() => {
    // A card that is away listens for nothing
    if (!isOnScreen) {
      return undefined
    }
    document.addEventListener('keydown', putAwayOnEscape)
    return (): void => {
      document.removeEventListener('keydown', putAwayOnEscape)
    }
  }, [isOnScreen])

  // A card that was put away leaves no trace on the page
  if (!isOnScreen) {
    return null
  }
  return (
    <section
      aria-label="Suggestion"
      className={SCHEDULER_CARD_CLASS}
      data-open=""
      data-specimen-overlay=""
      data-suggestion={phase}
    >
      <div className="flex items-start gap-2">
        <svg
          aria-hidden="true"
          className="mt-3 size-5 shrink-0 text-sky-200"
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          <path d="M12 2l1.8 5.6L19.5 9l-5.7 1.4L12 16l-1.8-5.6L4.5 9l5.7-1.4zM19 15l.9 2.6L22.5 18.5l-2.6.9L19 22l-.9-2.6-2.6-.9 2.6-.9z" />
        </svg>
        <p
          className="flex-1 pt-2.5 text-[15px] leading-snug"
          data-open-by-design="the entry is the suggestion itself: the page arrives with the card offered, as the assistant would raise it"
          role="status"
        >
          {phase === 'offered'
            ? 'You have two meetings left today. Shall I play the Quiet afternoon playlist?'
            : 'Playing the Quiet afternoon playlist.'}
        </p>
        <button
          aria-label="Dismiss suggestion"
          className={SCHEDULER_CLOSE_CLASS}
          data-specimen-start=""
          onClick={onPutAway}
          type="button"
        >
          <svg
            aria-hidden="true"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="2.4"
            viewBox="0 0 24 24"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      {/* Two answers while the card asks, one button while it plays */}
      {phase === 'offered' ? (
        <div className="flex gap-2">
          <button
            className={SCHEDULER_ANSWER_CLASS}
            data-suggestion-answer=""
            onClick={onYes}
            type="button"
          >
            <span>Yes</span>
          </button>
          <button
            className={SCHEDULER_ANSWER_CLASS}
            onClick={onPutAway}
            type="button"
          >
            <span>No</span>
          </button>
        </div>
      ) : (
        // Stop stands in a row of its own, as Yes and No do: a button that is a direct child of the card's column would take
        // its height from `flex-1` and be a 22px strip
        <div className="flex gap-2">
          <button
            className={SCHEDULER_ANSWER_CLASS}
            onClick={onPutAway}
            type="button"
          >
            <span>Stop</span>
          </button>
        </div>
      )}
    </section>
  )
}
