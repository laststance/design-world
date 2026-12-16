import { Dialog } from '@base-ui/react/dialog'
import { useRef } from 'react'
import type { ReactElement } from 'react'

import { AnswerPair } from './AnswerPair.tsx'
import {
  DIALOG_BACKDROP_CLASS,
  DIALOG_BODY_CLASS,
  DIALOG_FOOT_CLASS,
  DIALOG_POPUP_CLASS,
  DIALOG_TITLE_CLASS,
} from './class-names.ts'
import { isFirstLayerShown, PURPOSES } from './consent-model.ts'
import { ConsentButton } from './ConsentButton.tsx'
import { focusChoicesOpener, focusDialogStart } from './dialog-focus.ts'
import { PolicyRow } from './PolicyRow.tsx'
import { PurposeRow } from './PurposeRow.tsx'
import type { Consent } from './use-consent.ts'
import { useDialogPlace } from './use-dialog-place.ts'

/** What {@link PreferenceDialog} draws. */
interface PreferenceDialogProps {
  /** The notice's state and the way to change it. */
  readonly consent: Consent
}

/** The round close button of the dialog's corner: a dark disc with a cross, 40px (44px on a touch screen). */
const DIALOG_CLOSE_CLASS =
  'inline-flex size-10 any-pointer-coarse:size-11 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-white hover:bg-neutral-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 active:brightness-[0.82] motion-safe:transition-[filter,background-color] motion-safe:duration-150'

/**
 * The preference layer of the notice: a modal dialog with a bulk Reject all and Accept all at its top, a row for each
 * purpose (the necessary one fixed on, the others off until the reader turns them on, each with a list of its
 * cookies behind a disclosure), and Save at its foot, so that a reader can finish from either end. The bulk buttons
 * answer at once; Save stores the switches as they stand. Escape and the round close button leave the answer as it
 * was. Closed back to the first layer, it gives the focus back to the control that opened it; closed with no layer left,
 * it gives back nothing, and the page hands the focus to "Cookie settings" ({@link useNoticeFocus}). It stands under
 * the sample bar ({@link useDialogPlace}), so that the line that says what an answer costs stays clear while the reader
 * chooses.
 *
 * The specimen shell draws it for the variants that open it from their first layer (Customise, More options, Manage
 * cookies) and for the variant that is this dialog itself.
 *
 * @param props - The notice's state and its dispatcher.
 * @returns The dialog, open while the preference layer shows.
 *
 * @example
 * ```tsx
 * <PreferenceDialog consent={consent} />
 * ```
 */
export function PreferenceDialog({
  consent,
}: PreferenceDialogProps): ReactElement {
  const { state, dispatch } = consent
  const isDialogOpen = state.layer === 'preferences'
  const place = useDialogPlace(consent.barRef, isDialogOpen)
  const popupRef = useRef<HTMLDivElement>(null)
  return (
    <Dialog.Root
      onOpenChange={(isOpen) => {
        // Escape and the close button leave the layer with no answer
        if (!isOpen) {
          dispatch({ type: 'closePreferences' })
        }
      }}
      open={isDialogOpen}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className={DIALOG_BACKDROP_CLASS} />
        <Dialog.Popup
          className={DIALOG_POPUP_CLASS}
          data-covers-by-design="the variant is the cookie notice as a preference dialog, and its open card lies over the page it asks about"
          data-specimen-overlay=""
          // Back to the first layer, the focus returns to the control that opened this one; once no layer shows, the page
          // hands the focus to "Cookie settings" in the commit that closed the dialog
          finalFocus={
            isFirstLayerShown(state)
              ? (): boolean => focusChoicesOpener(document)
              : false
          }
          initialFocus={(): boolean => focusDialogStart(popupRef.current)}
          ref={popupRef}
          style={place}
        >
          {/* The body scrolls in a short window, and Firefox makes a box that scrolls a Tab stop of its own before the
              controls in it: the controls are the stops (#1102) */}
          <div className={DIALOG_BODY_CLASS} tabIndex={-1}>
            <div className="flex items-start justify-between gap-3">
              <Dialog.Title className={DIALOG_TITLE_CLASS}>
                Manage cookies
              </Dialog.Title>
              <Dialog.Close
                aria-label="Close without changing the answer"
                className={DIALOG_CLOSE_CLASS}
                data-specimen-start=""
              >
                <svg
                  aria-hidden="true"
                  className="size-4"
                  fill="none"
                  focusable="false"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeWidth="2"
                  viewBox="0 0 16 16"
                >
                  <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
                </svg>
              </Dialog.Close>
            </div>
            <Dialog.Description className="mt-2 text-sm leading-relaxed text-pretty text-neutral-700">
              Cookies are small files that a site stores in your browser. Some
              are needed to run the shop. The others are optional, and you
              choose whether we use them.
            </Dialog.Description>
            <PolicyRow surface="light" />
            <AnswerPair
              accept={{ label: 'Accept all', tone: 'inkLine' }}
              className="mt-2"
              dispatch={dispatch}
              first="reject"
              reject={{ label: 'Reject all', tone: 'inkLine' }}
            />
            <ul className="mt-4">
              {PURPOSES.map((purpose) => (
                <PurposeRow
                  consent={consent}
                  hasCookieList
                  key={purpose.id}
                  purpose={purpose}
                />
              ))}
            </ul>
          </div>
          <div className={DIALOG_FOOT_CLASS}>
            <ConsentButton
              className="w-full"
              onClick={() => {
                dispatch({ type: 'save' })
              }}
              tone="ink"
            >
              Save choices
            </ConsentButton>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
