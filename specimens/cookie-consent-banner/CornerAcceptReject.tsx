import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import { AnswerPair } from './AnswerPair.tsx'
import {
  CLOSE_ICON_CLASS,
  DARK_CARD_CLASS,
  CARD_DOCK_CLASS,
  DOCKED_CLASS,
  NOTICE_TEXT_CLASS,
} from './class-names.ts'
import type { ConsentConfig } from './consent-config.ts'
import { ConsentPage } from './ConsentPage.tsx'
import { CookieMark } from './CookieMark.tsx'
import { PolicyRow } from './PolicyRow.tsx'
import { useConsent } from './use-consent.ts'
import type { NoticeProps } from './use-consent.ts'

/** What this variant says of itself: a corner card whose two answers are one press each, and whose close icon refuses. */
const CONFIG: ConsentConfig = {
  variantId: 'cookie-consent-banner--corner-accept-reject',
  entry: 'first',
  blocksPage: false,
  hasPreferenceDialog: false,
  cost: 'Accepting takes 1 press. Refusing takes 1: Reject, or the close icon.',
  key: { tone: 'sky', label: 'Accept', surface: 'dark', hasSwitches: false },
}

/**
 * The card: a short sentence, the policy on a row of its own, and Accept and Reject side by side at one size. The close
 * icon is a third way to refuse, so that closing the card is never taken for a yes.
 *
 * @param props - The notice's state and dispatcher.
 * @returns The card, docked to the bottom left of the window.
 */
function CornerCard({ consent }: NoticeProps): ReactElement {
  const { dispatch } = consent
  return (
    <section
      aria-label="Cookie notice"
      className={`${DOCKED_CLASS} ${CARD_DOCK_CLASS} ml-4 w-[min(27.5rem,calc(100%-2rem))] ${DARK_CARD_CLASS}`}
    >
      <div className="flex gap-3 pr-10">
        <CookieMark className="mt-0.5 size-6 shrink-0 text-sky-300" />
        <p className={NOTICE_TEXT_CLASS}>
          We use cookies to run the shop and, if you agree, to count visits.
          Nothing optional is stored until you answer.
        </p>
      </div>
      <PolicyRow surface="dark" />
      <AnswerPair
        accept={{ label: 'Accept', tone: 'sky' }}
        className="mt-2"
        dispatch={dispatch}
        first="accept"
        isStart
        reject={{ label: 'Reject', tone: 'ghost' }}
      />
      <button
        aria-label="Close and refuse optional cookies"
        className={CLOSE_ICON_CLASS}
        onClick={() => {
          dispatch({ type: 'reject' })
        }}
        type="button"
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
      </button>
    </section>
  )
}

/**
 * Cookie consent banner, Corner card with accept and reject: a small dark card in the corner of the window that covers
 * little of the page. Accept and Reject stand side by side at one size, so refusing is as easy as accepting, and the
 * close icon counts as a refusal. The answer is kept in the tab and shown in the bar above the shop, and Cookie
 * settings in the footer brings the card back.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `cookie-consent-banner--corner-accept-reject`.
 *
 * @param props - The state the specimen starts in: `closed` starts with no card.
 * @returns The sample shop with the card.
 *
 * @example
 * ```tsx
 * <CornerAcceptReject initialState="open" />
 * ```
 */
export default function CornerAcceptReject({
  initialState,
}: SpecimenProps): ReactElement {
  const consent = useConsent(CONFIG, initialState)
  return (
    <AppScreen inert={consent.isBlocked}>
      <ConsentPage
        config={CONFIG}
        consent={consent}
        notice={<CornerCard consent={consent} />}
      />
    </AppScreen>
  )
}
