import { Button } from '@base-ui/react/button'
import { useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { handFocus } from '../shared/hand-focus.ts'
import {
  BUTTON_WORDS_CLASS,
  CLOSE_ON_LIGHT_CLASS,
  PAGE_CLASS,
  PAGE_HEADING_CLASS,
  QUIET_BUTTON_CLASS,
} from '../shared/overlay-class-names.ts'
import { CloseIcon } from '../shared/overlay-icons.tsx'
import { ReservedNote } from '../shared/ReservedNote.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  CLOSE_PLACE_CLASS,
  DRAFT_ROW_CLASS,
  FADE_CLASS,
  LINK_LIST_CLASS,
  OFF_CLASS,
  SLOT_CLASS,
  STACK_CLASS,
  STRIP_CLASS,
  STRIP_LINK_CLASS,
  STRIP_LINK_WORDS_CLASS,
  STRIP_TEXT_CLASS,
} from './legal-strip-class-names.ts'
import {
  NOTE_SENTENCES,
  initialStripState,
  noteWords,
  stripReducer,
} from './legal-strip-model.ts'
import { StateKey } from './StateKey.tsx'

/** The links of the strip, as a row of their own: the document each would open, in a made-up product. */
const STRIP_LINKS: readonly string[] = [
  'Terms',
  'Usage policy',
  'Privacy notice',
  'Your choices',
  'Accuracy',
]

/** The drafts the page lists, so that the strip sits above something. */
const DRAFTS: readonly { readonly title: string; readonly meta: string }[] = [
  { title: 'Welcome note', meta: 'Edited today' },
  { title: 'Release plan', meta: 'Edited yesterday' },
  { title: 'Reading list', meta: 'Edited last week' },
]

/**
 * Banner, Legal strip with a dismiss: a tinted band across the top of a made-up assistant's page that carries the
 * terms, the data notice and a caution about its answers, with the five documents as a row of links of their own (never
 * links inside the sentence) and a close control. Closing remembers the choice: a dashed slot of the same height stands
 * where the strip was, so nothing below it moves, and a simulated reload keeps it closed. Focus goes to the page's
 * heading when the strip goes. The strip and its slot cross-fade over 200 ms where motion is welcome. A key under the
 * page names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `banner--legal-strip-dismiss`. The
 * state a specimen starts in decides whether the strip starts shown or closed.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with the strip, a short list of drafts and the key.
 *
 * @example
 * ```tsx
 * <LegalStrip initialState="open" />
 * ```
 */
export default function LegalStrip({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    stripReducer,
    initialState,
    initialStripState,
  )
  const heading = useRef<HTMLHeadingElement>(null)
  const { isRemembered } = state
  return (
    <AppScreen>
      <div className={STACK_CLASS}>
        {/* The strip keeps its room while it is closed, so that the page below it stays where it is */}
        <section
          aria-label="Terms and data notice"
          className={`${STRIP_CLASS} ${FADE_CLASS} ${isRemembered ? OFF_CLASS : ''}`}
          inert={isRemembered}
        >
          <p className={STRIP_TEXT_CLASS}>
            Alder is an assistant and can make mistakes, so check its answers
            before you rely on them. Some conversations may be reviewed to
            improve it, and your choices decide which.
          </p>
          <ul className={LINK_LIST_CLASS}>
            {STRIP_LINKS.map((words) => (
              <li key={words}>
                <a
                  className={STRIP_LINK_CLASS}
                  href="#strip-note"
                  onClick={(event) => {
                    // The link is a stand-in: the page stays where it is and says what a real one would do
                    event.preventDefault()
                    dispatch({ type: 'link' })
                  }}
                >
                  <span className={STRIP_LINK_WORDS_CLASS}>{words}</span>
                </a>
              </li>
            ))}
          </ul>
          <Button
            aria-label="Close the notice"
            className={`${CLOSE_ON_LIGHT_CLASS} ${CLOSE_PLACE_CLASS}`}
            data-specimen-start={isRemembered ? undefined : ''}
            onClick={() => {
              dispatch({ type: 'close' })
              // The strip is leaving: focus goes to the heading that stays, never to the page's body, with the keyboard's
              // ring only after a key
              handFocus(heading.current)
            }}
          >
            <CloseIcon className="size-4" />
          </Button>
        </section>
        <div
          className={`${SLOT_CLASS} ${FADE_CLASS} ${isRemembered ? '' : OFF_CLASS}`}
          inert={!isRemembered}
        >
          <span>Strip closed. The choice is remembered for next visits.</span>
          <Button
            className={QUIET_BUTTON_CLASS}
            data-specimen-start={isRemembered ? '' : undefined}
            onClick={() => {
              dispatch({ type: 'show-again' })
              heading.current?.focus()
            }}
          >
            <span className={BUTTON_WORDS_CLASS}>Show the strip again</span>
          </Button>
        </div>
      </div>
      <div className={PAGE_CLASS}>
        <h1 className={PAGE_HEADING_CLASS} ref={heading} tabIndex={-1}>
          Drafts
        </h1>
        <ul className="flex flex-col gap-2">
          {DRAFTS.map((draft) => (
            <li className={DRAFT_ROW_CLASS} key={draft.title}>
              <span className="font-medium">{draft.title}</span>
              <span className="text-neutral-400">{draft.meta}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            className={QUIET_BUTTON_CLASS}
            onClick={() => {
              dispatch({ type: 'reload' })
            }}
          >
            <span className={BUTTON_WORDS_CLASS}>Load the page again</span>
          </Button>
          <span className="text-sm text-neutral-300 tabular-nums">
            Page loaded {state.loadCount}{' '}
            {state.loadCount === 1 ? 'time' : 'times'}
          </span>
        </div>
        {/* The line keeps the room of its longest sentence, so that the first press moves nothing under it */}
        <ReservedNote
          id="strip-note"
          sentences={NOTE_SENTENCES}
          words={noteWords(state.note)}
        />
        <StateKey />
      </div>
    </AppScreen>
  )
}
