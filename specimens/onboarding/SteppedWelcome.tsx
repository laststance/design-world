import { Dialog } from '@base-ui/react/dialog'
import { useEffect, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  DIALOG_BODY_CLASS,
  DIALOG_CARD_CLASS,
  DIALOG_DESCRIPTION_CLASS,
} from '../shared/dialog-class-names.ts'
import { BACKDROP_CLASS } from '../shared/modal-class-names.ts'
import { StatusLine } from '../shared/OpenerList.tsx'
import { ArrowIcon } from '../shared/popup-icons.tsx'
import {
  QUIET_SIZED_BUTTON_CLASS,
  STRONG_SIZED_BUTTON_CLASS,
} from '../shared/sized-button-class-names.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  BAR_CLASS,
  BAR_REACHED_CLASS,
  BARS_CLASS,
  CLOSE_WELCOME_CLASS,
  LIST_ROW_CLASS,
  ROW_BUTTON_WIDTH_CLASS,
  STEP_BLOCK_CLASS,
  STEP_COUNT_CLASS,
  STEP_HEADING_CLASS,
  WELCOME_ACTIONS_CLASS,
  WELCOME_KEYFRAMES,
  WITH_ICON_CLASS,
} from './welcome-class-names.ts'
import {
  WELCOME_STEPS,
  initialWelcomeState,
  stepLabel,
  triggerLabelOf,
  welcomeReducer,
} from './welcome-model.ts'
import { WelcomeKey } from './WelcomeKey.tsx'

/** The id of the trigger, which the dialog names as the one that opened it, so that focus returns to it. */
const TRIGGER_ID = 'welcome-trigger'

/** The made-up things on the household list that stands behind the welcome. */
const LIST_ITEMS: readonly string[] = ['Oat milk', 'Lemons', 'Dish soap']

/**
 * Onboarding, Stepped welcome dialog: a button on a made-up household list raises a modal welcome of three steps. Each
 * step holds a heading, a few words, a count that a live region says, three bars and the buttons: Close (which keeps the
 * step), Back (dim on the first step) and Next, which becomes Get started on the last. A press on Next or Back moves
 * focus to the new step's heading. Escape, Close and a press outside put the welcome away, focus returns to the trigger,
 * and a welcome left part-way reads Resume welcome on the trigger. The page's status line says what the last press did.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `onboarding--stepped-welcome-dialog`.
 *
 * @param props - The state the specimen starts in: `open` raises the welcome on its first step.
 * @returns The fake application with the household list, the trigger, the welcome and the key of states.
 *
 * @example
 * ```tsx
 * <SteppedWelcome initialState="open" />
 * ```
 */
export default function SteppedWelcome({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    welcomeReducer,
    initialState === 'open',
    initialWelcomeState,
  )
  const headingRef = useRef<HTMLHeadingElement>(null)
  const step = WELCOME_STEPS[state.stepIndex]
  const isFirst = state.stepIndex === 0
  const isLast = state.stepIndex === WELCOME_STEPS.length - 1

  // Focus follows the reader to the new step's heading, but never moves while the page opens
  useEffect(() => {
    // The counter is 0 until the reader's first press on Next or Back
    if (state.focusRequest === 0) {
      return
    }
    headingRef.current?.focus()
  }, [state.focusRequest])

  return (
    <Dialog.Root
      onOpenChange={(isOpen) => {
        dispatch({ type: isOpen ? 'open' : 'close' })
      }}
      open={state.isOpen}
      triggerId={TRIGGER_ID}
    >
      <style>{WELCOME_KEYFRAMES}</style>
      <AppScreen inert={state.isOpen}>
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-4 md:px-8 md:py-6">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-semibold text-neutral-50">
              Household list
            </h1>
            <Dialog.Trigger
              className={`${QUIET_SIZED_BUTTON_CLASS} min-w-40`}
              data-specimen-start=""
              id={TRIGGER_ID}
            >
              {triggerLabelOf(state)}
            </Dialog.Trigger>
          </header>
          <ul aria-label="On the list" className="flex flex-col gap-2">
            {LIST_ITEMS.map((item) => (
              <li className={LIST_ROW_CLASS} key={item}>
                {item}
              </li>
            ))}
          </ul>
          <StatusLine label="Last event" message={state.message} />
          <WelcomeKey />
        </div>
      </AppScreen>
      <Dialog.Portal>
        <Dialog.Backdrop className={BACKDROP_CLASS} />
        <Dialog.Popup
          className={DIALOG_CARD_CLASS}
          data-covers-by-design="the variant is the welcome dialog itself, and its open card lies over the page it welcomes to"
          data-specimen-overlay=""
          initialFocus={headingRef}
        >
          <div className={DIALOG_BODY_CLASS}>
            <p className={STEP_COUNT_CLASS} role="status">
              {stepLabel(state.stepIndex)}
            </p>
            {/* A new step is a new block, so that its words slide in where motion is welcome */}
            <div className={STEP_BLOCK_CLASS} key={state.stepIndex}>
              <Dialog.Title
                className={STEP_HEADING_CLASS}
                ref={headingRef}
                tabIndex={-1}
              >
                {step?.title}
              </Dialog.Title>
              <Dialog.Description className={DIALOG_DESCRIPTION_CLASS}>
                {step?.body}
              </Dialog.Description>
            </div>
            <div aria-hidden="true" className={BARS_CLASS}>
              {WELCOME_STEPS.map((candidate, index) => (
                <span
                  className={
                    index <= state.stepIndex ? BAR_REACHED_CLASS : BAR_CLASS
                  }
                  key={candidate.id}
                />
              ))}
            </div>
          </div>
          <div className={WELCOME_ACTIONS_CLASS}>
            <Dialog.Close
              className={`${QUIET_SIZED_BUTTON_CLASS} ${CLOSE_WELCOME_CLASS}`}
            >
              Close
            </Dialog.Close>
            <button
              aria-disabled={isFirst ? true : undefined}
              className={`${QUIET_SIZED_BUTTON_CLASS} ${ROW_BUTTON_WIDTH_CLASS}`}
              onClick={() => {
                // Nothing is before the first step
                if (!isFirst) {
                  dispatch({ type: 'back' })
                }
              }}
              type="button"
            >
              Back
            </button>
            <button
              className={`${STRONG_SIZED_BUTTON_CLASS} ${ROW_BUTTON_WIDTH_CLASS} ${isLast ? '' : WITH_ICON_CLASS}`}
              data-specimen-start=""
              onClick={() => {
                dispatch({ type: isLast ? 'finish' : 'next' })
              }}
              type="button"
            >
              {isLast ? 'Get started' : 'Next'}
              {isLast ? null : (
                <ArrowIcon className="size-4" direction="right" />
              )}
            </button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
