import { Menu } from '@base-ui/react/menu'
import { useReducer, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { SpinnerIcon } from '../shared/form-icons.tsx'
import { StatusLine } from '../shared/OpenerList.tsx'
import { CheckIcon, ChevronDownIcon } from '../shared/popup-icons.tsx'
import { usePendingTask } from '../shared/use-pending-task.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  COMBO_ARROW_CLASS,
  COMBO_CONSEQUENCE_CLASS,
  COMBO_GROUP_CLASS,
  COMBO_ITEM_CLASS,
  COMBO_MAIN_CLASS,
  COMBO_MARK_CLASS,
  COMBO_POPUP_CLASS,
  COMBO_TITLE_CLASS,
  POST_CARD_CLASS,
  STATUS_WORD_CLASS,
  SWITCH_BOX_CLASS,
  SWITCH_ROW_CLASS,
} from './combo-class-names.ts'
import { ComboKey } from './ComboKey.tsx'
import {
  METHODS,
  initialPublishState,
  isPublishBlocked,
  isMethodId,
  methodOf,
  publishReducer,
} from './publish-model.ts'

/** How long the pretend work takes, in milliseconds: long enough to read the spinner and the word for the work. */
const WORK_MS = 1200

/** The gap between the group and its menu, in pixels. */
const MENU_GAP_PX = 6

/**
 * Combo button, Options with a consequence line: a made-up post with a green combo button. The main half carries a way of
 * publishing and does it in one press; the arrow half opens a menu of three ways, each with a title and a line on what
 * it will do to the post and to the readers. Choosing one only relabels the main half and closes the menu: nothing is
 * published until the main half is pressed. The press shows a spinner and the word for the work, ignores a second press,
 * and the post's status changes when it ends. A switch makes the preview check fail, which turns both halves off together
 * with a line that says why. The menu is drawn inside the page's main area and its arrow keys, Enter, Escape and
 * type-ahead are Base UI's.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `combo-button--option-with-consequence`.
 *
 * @param props - The state the specimen starts in: `open` starts with the menu open, as the still shows it.
 * @returns The fake application with the post, the combo button and the key of states.
 *
 * @example
 * ```tsx
 * <PublishCombo initialState="open" />
 * ```
 */
export default function PublishCombo({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    publishReducer,
    undefined,
    initialPublishState,
  )
  // The element inside the main area that the menu is drawn into
  const [popupHost, setPopupHost] = useState<HTMLDivElement | null>(null)
  const [isMenuOpen, setIsMenuOpen] = useState(initialState === 'open')
  const groupRef = useRef<HTMLDivElement>(null)
  const method = methodOf(state.methodId)
  // The menu shows once the page's main area is there to hold it
  const isMenuShown = isMenuOpen && popupHost !== null
  const isWorking = state.phase === 'working'
  const isOff = isPublishBlocked(state)

  // The pretend work ends by itself
  usePendingTask(
    isWorking,
    () => {
      dispatch({ type: 'finish' })
    },
    WORK_MS,
  )

  return (
    <AppScreen>
      <div className="contents" ref={setPopupHost}>
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-4 md:px-8 md:py-6">
          <header>
            <h1 className="text-xl font-semibold text-neutral-50">
              Post editor
            </h1>
          </header>
          <article aria-labelledby="post-heading" className={POST_CARD_CLASS}>
            <div className="flex flex-col gap-2">
              <h2
                className="text-base font-semibold text-neutral-50"
                id="post-heading"
              >
                Spring planting notes
              </h2>
              <p className="flex flex-wrap items-center gap-2 text-sm text-neutral-300">
                Status
                <span className={STATUS_WORD_CLASS}>{state.status}</span>
              </p>
            </div>
            <div
              aria-label="Publish the post"
              className={COMBO_GROUP_CLASS}
              ref={groupRef}
              role="group"
            >
              <button
                aria-busy={isWorking}
                aria-disabled={isOff ? true : undefined}
                className={COMBO_MAIN_CLASS}
                data-specimen-start=""
                // A modal menu holds the page still while it is open: the main half waits for its close
                inert={isMenuShown}
                onClick={() => {
                  dispatch({ type: 'run' })
                }}
                type="button"
              >
                {isWorking ? (
                  <>
                    <SpinnerIcon className="size-4" />
                    {method.busyWord}
                  </>
                ) : (
                  method.title
                )}
              </button>
              <Menu.Root
                onOpenChange={(isOpen, details) => {
                  // A half that is off does not open its menu either
                  if (isOpen && isOff) {
                    details.cancel()
                    return
                  }
                  setIsMenuOpen(isOpen)
                }}
                open={isMenuShown}
              >
                <Menu.Trigger
                  aria-disabled={isOff ? true : undefined}
                  aria-label="Choose how to publish"
                  className={COMBO_ARROW_CLASS}
                >
                  <ChevronDownIcon />
                </Menu.Trigger>
                <Menu.Portal container={popupHost}>
                  <Menu.Positioner
                    align="start"
                    anchor={groupRef}
                    sideOffset={MENU_GAP_PX}
                  >
                    <Menu.Popup
                      className={COMBO_POPUP_CLASS}
                      data-specimen-overlay=""
                    >
                      <Menu.RadioGroup
                        onValueChange={(value) => {
                          // The group reports its value untyped, so a value that is no way of publishing is ignored
                          if (isMethodId(value)) {
                            dispatch({ type: 'choose', methodId: value })
                          }
                        }}
                        value={state.methodId}
                      >
                        {METHODS.map((candidate) => (
                          <Menu.RadioItem
                            className={COMBO_ITEM_CLASS}
                            closeOnClick
                            key={candidate.id}
                            value={candidate.id}
                          >
                            <span className={COMBO_MARK_CLASS}>
                              <Menu.RadioItemIndicator>
                                <CheckIcon />
                              </Menu.RadioItemIndicator>
                            </span>
                            <span>
                              <span className={COMBO_TITLE_CLASS}>
                                {candidate.title}
                              </span>
                              <span className={COMBO_CONSEQUENCE_CLASS}>
                                {candidate.consequence}
                              </span>
                            </span>
                          </Menu.RadioItem>
                        ))}
                      </Menu.RadioGroup>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.Root>
            </div>
            <div className="grid">
              <span
                aria-hidden="true"
                className="invisible col-start-1 row-start-1 text-sm before:content-[attr(data-sentence)]"
                data-sentence="The preview check fails, so publishing is off until it passes."
              />
              <p
                className="col-start-1 row-start-1 text-sm text-neutral-300"
                role="status"
              >
                {state.isCheckFailing
                  ? 'The preview check fails, so publishing is off until it passes.'
                  : 'The preview check passes.'}
              </p>
            </div>
            <label className={SWITCH_ROW_CLASS} inert={isMenuShown}>
              <input
                checked={state.isCheckFailing}
                className={SWITCH_BOX_CLASS}
                onChange={(event) => {
                  dispatch({
                    type: 'fail-check',
                    isFailing: event.currentTarget.checked,
                  })
                }}
                type="checkbox"
              />
              Make the preview check fail, to see both halves off
            </label>
          </article>
          <StatusLine label="Last event" message={state.message} />
          <ComboKey />
        </div>
      </div>
    </AppScreen>
  )
}
