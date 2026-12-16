import { Dialog } from '@base-ui/react/dialog'
import { useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import { AnswerPair } from './AnswerPair.tsx'
import {
  DIALOG_BACKDROP_CLASS,
  DIALOG_BODY_CLASS,
  DIALOG_FOOT_CLASS,
  DIALOG_POPUP_CLASS,
  DIALOG_TITLE_CLASS,
} from './class-names.ts'
import type { ConsentConfig } from './consent-config.ts'
import { isFirstLayerShown } from './consent-model.ts'
import { ConsentPage } from './ConsentPage.tsx'
import { CookieMark } from './CookieMark.tsx'
import { focusDialogStart } from './dialog-focus.ts'
import { PolicyRow } from './PolicyRow.tsx'
import { useConsent } from './use-consent.ts'
import type { NoticeProps } from './use-consent.ts'
import { useDialogPlace } from './use-dialog-place.ts'

/** What this variant says of itself: a dialog that holds the page back, with a refusal that is one press and an equal answer. */
const CONFIG: ConsentConfig = {
  variantId: 'cookie-consent-banner--modal-decline-accept',
  entry: 'first',
  blocksPage: true,
  hasPreferenceDialog: false,
  cost: 'Accepting takes 1 press. Refusing takes 1: Decline, or Escape. The dialog holds the page back until it is answered.',
  key: {
    tone: 'inkLine',
    label: 'Accept',
    surface: 'light',
    hasSwitches: false,
  },
}

/**
 * The dialog: a title with the drawn cookie, a paragraph that says what is stored, a second that says what a refusal
 * does, the policy on a row of its own, and Decline and Accept of one style at the foot. The page behind is inert and
 * the scrim is no way out: only an answer ends it, and Escape is a refusal. It gives the focus back to nothing: the
 * page hands it to "Cookie settings" ({@link useNoticeFocus}). It stands under the sample bar ({@link useDialogPlace}),
 * so that the line that says what an answer costs stays clear.
 *
 * @param props - The notice's state and dispatcher.
 * @returns The dialog, open while the first layer shows; it fades out when it is answered and is taken from the page
 * once it has.
 */
function DeclineAcceptDialog({ consent }: NoticeProps): ReactElement {
  const { dispatch } = consent
  const popupRef = useRef<HTMLDivElement>(null)
  const isDialogOpen = isFirstLayerShown(consent.state)
  const place = useDialogPlace(consent.barRef, isDialogOpen)
  return (
    <Dialog.Root
      disablePointerDismissal
      onOpenChange={(isOpen) => {
        // Escape is a refusal, never an acceptance
        if (!isOpen) {
          dispatch({ type: 'reject' })
        }
      }}
      open={isDialogOpen}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className={DIALOG_BACKDROP_CLASS} />
        <Dialog.Popup
          className={DIALOG_POPUP_CLASS}
          data-covers-by-design="the variant is the cookie notice as a modal, and its open card lies over the page it asks about"
          data-specimen-overlay=""
          // An answer ends the notice, and the page hands the focus to "Cookie settings" in the commit of the answer
          finalFocus={false}
          // Focus goes to the refusal, the answer that stores nothing, and not to the first link
          initialFocus={(): boolean => focusDialogStart(popupRef.current)}
          ref={popupRef}
          style={place}
        >
          {/* The body scrolls in a short window, and Firefox makes a box that scrolls a Tab stop of its own before the
              controls in it: the controls are the stops (#1102) */}
          <div className={DIALOG_BODY_CLASS} tabIndex={-1}>
            <div className="flex items-center gap-2">
              <CookieMark className="size-7 shrink-0 text-neutral-900" />
              <Dialog.Title className={DIALOG_TITLE_CLASS}>
                Cookies on Pellwick Bakery
              </Dialog.Title>
            </div>
            <Dialog.Description className="mt-3 text-sm leading-relaxed text-pretty text-neutral-800">
              We store small files on your device to keep your basket, to count
              visits and to learn which pages are slow. You can allow all of
              that or only what the basket needs.
            </Dialog.Description>
            <p className="mt-3 text-sm leading-relaxed text-pretty text-neutral-800">
              If you decline, nothing is tracked while you browse. We keep one
              small cookie that remembers you said no, so that we do not ask
              again on every page.
            </p>
            <PolicyRow surface="light" />
            <p className="text-[13px] text-neutral-700">Escape declines.</p>
          </div>
          <AnswerPair
            accept={{ label: 'Accept', tone: 'inkLine' }}
            className={`${DIALOG_FOOT_CLASS} sm:justify-end`}
            dispatch={dispatch}
            first="reject"
            isStart
            reject={{ label: 'Decline', tone: 'inkLine' }}
          />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/**
 * Cookie consent banner, Modal with two equal answers: a dialog centred over a dimmed page that holds the page back
 * until it is answered. Its second paragraph says what a refusal does, and Decline and Accept are buttons of one style,
 * so that neither looks like the default. Because Decline is one press and lets the reader in, the dialog is a question
 * and not a toll. Focus stays inside while it is open, and Escape declines.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `cookie-consent-banner--modal-decline-accept`.
 *
 * @param props - The state the specimen starts in: `closed` starts with no dialog.
 * @returns The sample shop with the dialog.
 *
 * @example
 * ```tsx
 * <ModalDeclineAccept initialState="open" />
 * ```
 */
export default function ModalDeclineAccept({
  initialState,
}: SpecimenProps): ReactElement {
  const consent = useConsent(CONFIG, initialState)
  return (
    <AppScreen inert={consent.isBlocked}>
      <ConsentPage
        config={CONFIG}
        consent={consent}
        notice={<DeclineAcceptDialog consent={consent} />}
      />
    </AppScreen>
  )
}
