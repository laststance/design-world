import { Button } from '@base-ui/react/button'
import { useReducer, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'
import { useTextClock } from '../shared/use-text-clock.ts'

import {
  CAPTION_CLASS,
  CONTROL_ROW_CLASS,
  FIGURE_CLASS,
  HEADLINE_CLASS,
  LINK_CLASS,
  LINK_WORDS_CLASS,
  NOTE_CLASS,
  PAGE_CLASS,
  SENTENCE_CLASS,
  TOGGLE_CLASS,
  TOGGLE_WORDS_CLASS,
  WORDS_CLASS,
} from './demo-class-names.ts'
import {
  captionOf,
  delayOf,
  demoReducer,
  initialDemoState,
} from './demo-model.ts'
import { DemoKey, SceneDots } from './DemoKey.tsx'
import { DemoScreen } from './DemoScreen.tsx'

/**
 * Download with a demo loop: the thank-you page that follows a download click, with the headline and the manual link
 * beside a silent demo of the product. While the download starts, the wait is spent on a first look: a request is
 * typed, the agent answers, and a change waits for approval, three scenes in a loop. The demo is a picture, hidden from
 * assistive technology and described by its caption; a control pauses and plays it, and a reader who asked for less
 * motion is given the last scene standing still.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `confirmation-page--download-with-demo-loop`. The state a specimen starts in makes no difference to a page that
 * moves by itself, so it takes no props.
 *
 * @returns The page with the words, the demo and the key of states.
 *
 * @example
 * ```tsx
 * <DemoLoop />
 * ```
 */
export default function DemoLoop(): ReactElement {
  const isReducedMotion = useReducedMotion()
  const [state, dispatch] = useReducer(
    demoReducer,
    isReducedMotion,
    initialDemoState,
  )
  const [isNoteShown, setIsNoteShown] = useState(false)
  // The loop ticks on one clock, which a pause stops and a change of the motion setting answers
  useTextClock({
    dispatch,
    isReducedMotion,
    tickType: 'tick',
    delayMs: delayOf(state),
    restartKey: state,
  })
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <section aria-labelledby="demo-title" className={WORDS_CLASS}>
          <p className="flex items-center gap-2 text-lg font-semibold text-neutral-50">
            <span
              aria-hidden="true"
              className="size-7 rounded-lg bg-linear-to-br from-amber-300 to-rose-400"
            />
            Stoatwhorl
          </p>
          <h1 className={HEADLINE_CLASS} id="demo-title">
            You are about to get Stoatwhorl
          </h1>
          <p className={SENTENCE_CLASS}>
            Your download starts by itself. If it does not, use the link below.
          </p>
          <a
            className={LINK_CLASS}
            href="#download-note"
            onClick={(event) => {
              // The link is a stand-in: the page stays where it is and says what a real one would do
              event.preventDefault()
              setIsNoteShown(true)
            }}
          >
            <span className={LINK_WORDS_CLASS}>Download it by hand</span>
          </a>
          <p className={NOTE_CLASS} id="download-note" role="status">
            {isNoteShown
              ? 'In a real page the file starts downloading again here.'
              : ''}
          </p>
        </section>
        <figure className={FIGURE_CLASS}>
          <div aria-hidden="true">
            <DemoScreen state={state} />
          </div>
          <figcaption className={CAPTION_CLASS}>
            A silent demo of a made-up app. {captionOf(state)}.
          </figcaption>
          <div className={CONTROL_ROW_CLASS}>
            <Button
              className={TOGGLE_CLASS}
              data-specimen-start=""
              onClick={() => {
                dispatch({ type: 'toggle' })
              }}
            >
              <span className={TOGGLE_WORDS_CLASS}>
                {state.isPlaying ? 'Pause the demo' : 'Play the demo'}
              </span>
            </Button>
            <SceneDots on={state.sceneIndex} />
          </div>
        </figure>
      </div>
      <div className="px-4 pb-8 lg:px-8">
        <DemoKey />
      </div>
    </AppScreen>
  )
}
