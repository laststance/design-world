import { Button } from '@base-ui/react/button'
import { Dialog } from '@base-ui/react/dialog'
import { useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  BUTTON_WORDS_CLASS,
  CLOSE_ON_DARK_CLASS,
  PAGE_CLASS,
  PAGE_HEADING_CLASS,
  QUIET_BUTTON_CLASS,
} from '../shared/overlay-class-names.ts'
import { CloseIcon } from '../shared/overlay-icons.tsx'
import { ReservedNote } from '../shared/ReservedNote.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import { Sparkle } from './Sparkle.tsx'
import {
  ANSWER_CLASS,
  ANSWERS_CLASS,
  CARD_CLASS,
  CLOSE_CORNER_CLASS,
  QUESTION_CLASS,
  QUESTION_ROW_CLASS,
  SOFT_BACKDROP_CLASS,
  TILE_CLASS,
  TILES_CLASS,
} from './suggestion-class-names.ts'
import {
  OUTCOME_SENTENCES,
  initialSuggestionState,
  outcomeWords,
  suggestionReducer,
} from './suggestion-model.ts'
import { SuggestionKey } from './SuggestionKey.tsx'

/** The blocks of the calendar behind the card: each a made-up meeting on a bright ground. */
const TILES: readonly {
  readonly title: string
  readonly time: string
  readonly ground: string
}[] = [
  { title: 'Standup', time: '9:30', ground: 'bg-amber-300' },
  { title: 'Design review', time: '11:00', ground: 'bg-rose-300' },
  { title: 'Lunch break', time: '12:30', ground: 'bg-emerald-300' },
  { title: 'Planning', time: '14:00', ground: 'bg-sky-300' },
  { title: 'One to one', time: '15:30', ground: 'bg-violet-300' },
  { title: 'Open time', time: '16:30', ground: 'bg-fuchsia-300' },
  { title: 'Reading', time: '17:00', ground: 'bg-lime-300' },
  { title: 'Wrap up', time: '17:30', ground: 'bg-orange-300' },
]

/**
 * Modal, Suggestion card with yes and no: a frosted card raised by a made-up calendar app, over its colourful tiles. It
 * asks one question, phrased so that either answer is a full reply: Yes and No are two buttons of one width and one
 * weight, and a close cross in the corner is a third way out that asks nothing of the reader. Focus lands on Yes, Escape
 * dismisses, and the page behind says in a line what each way out led to. A button on the page asks again. A key under
 * the page names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `modal--yes-no-suggestion-card`. The state a specimen starts in decides whether the card starts open.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with its calendar and its card.
 *
 * @example
 * ```tsx
 * <YesNoSuggestion initialState="open" />
 * ```
 */
export default function YesNoSuggestion({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    suggestionReducer,
    initialState,
    initialSuggestionState,
  )
  const yesButton = useRef<HTMLButtonElement>(null)
  const askAgain = useRef<HTMLButtonElement>(null)
  return (
    <Dialog.Root
      onOpenChange={(open) => {
        // A way out that is none of the buttons (Escape, a press outside) is a dismissal
        if (!open) {
          dispatch({ type: 'answer', answer: 'dismissed' })
        }
      }}
      open={state.isOpen}
    >
      <AppScreen inert={state.isOpen}>
        <div className={PAGE_CLASS}>
          <h1 className={PAGE_HEADING_CLASS}>Today</h1>
          <ul className={TILES_CLASS}>
            {TILES.map((tile) => (
              <li className={`${TILE_CLASS} ${tile.ground}`} key={tile.title}>
                <span>{tile.title}</span>
                <span>{tile.time}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              className={QUIET_BUTTON_CLASS}
              data-specimen-start={state.isOpen ? undefined : ''}
              onClick={() => {
                dispatch({ type: 'ask-again' })
              }}
              ref={askAgain}
            >
              <span className={BUTTON_WORDS_CLASS}>Ask me again</span>
            </Button>
          </div>
          {/* The line keeps the room of its longest outcome, so that an answer moves nothing under it */}
          <ReservedNote
            sentences={OUTCOME_SENTENCES}
            words={outcomeWords(state.answer)}
          />
          <SuggestionKey />
        </div>
      </AppScreen>
      <Dialog.Portal>
        <Dialog.Backdrop className={SOFT_BACKDROP_CLASS} />
        <Dialog.Popup
          className={CARD_CLASS}
          data-covers-by-design="the entry is the modal dialog itself, and its open card lies over the page it interrupts"
          data-specimen-overlay=""
          finalFocus={askAgain}
          initialFocus={yesButton}
        >
          <div className={QUESTION_ROW_CLASS}>
            <Sparkle />
            <Dialog.Title className={QUESTION_CLASS}>
              There is not much on your calendar today. Shall I play a focus mix
              to help you settle in?
            </Dialog.Title>
          </div>
          <div className={ANSWERS_CLASS}>
            <Button
              className={ANSWER_CLASS}
              data-specimen-start=""
              onClick={() => {
                dispatch({ type: 'answer', answer: 'yes' })
              }}
              ref={yesButton}
            >
              <span className={BUTTON_WORDS_CLASS}>Yes</span>
            </Button>
            <Button
              className={ANSWER_CLASS}
              onClick={() => {
                dispatch({ type: 'answer', answer: 'no' })
              }}
            >
              <span className={BUTTON_WORDS_CLASS}>No</span>
            </Button>
          </div>
          {/* The cross comes last in the order of the keys, and stands in the corner by its place */}
          <Dialog.Close
            aria-label="Close"
            className={`${CLOSE_ON_DARK_CLASS} ${CLOSE_CORNER_CLASS}`}
          >
            <CloseIcon className="size-4" />
          </Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
