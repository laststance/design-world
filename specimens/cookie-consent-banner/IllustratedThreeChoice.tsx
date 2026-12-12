import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import { AnswerPair } from './AnswerPair.tsx'
import {
  DARK_CARD_CLASS,
  CARD_DOCK_CLASS,
  DOCKED_CLASS,
  NOTICE_TEXT_CLASS,
} from './class-names.ts'
import type { ConsentConfig } from './consent-config.ts'
import { ConsentButton } from './ConsentButton.tsx'
import { ConsentPage } from './ConsentPage.tsx'
import { CookieMark } from './CookieMark.tsx'
import { PolicyRow } from './PolicyRow.tsx'
import { useConsent } from './use-consent.ts'
import type { NoticeProps } from './use-consent.ts'

/** What this variant says of itself: three answers in two tiers, the refusal named for what it keeps. */
const CONFIG: ConsentConfig = {
  variantId: 'cookie-consent-banner--illustrated-three-choice',
  entry: 'first',
  blocksPage: false,
  hasPreferenceDialog: true,
  cost: 'Accepting takes 1 press. Refusing takes 1: Necessary cookies only. Customise settings opens the choices by purpose.',
  key: {
    tone: 'sky',
    label: 'Accept all cookies',
    surface: 'dark',
    hasSwitches: false,
  },
}

/**
 * The card: a large line drawing of a cookie, a sentence that says what each of the first two buttons does, the policy
 * on a row of its own, two buttons of one fill and one size, and a quieter outlined Customise settings across the width.
 *
 * @param props - The notice's state and dispatcher.
 * @returns The card, docked to the bottom right of the window.
 */
function IllustratedNotice({ consent }: NoticeProps): ReactElement {
  const { dispatch } = consent
  return (
    <section
      aria-label="Cookie notice"
      className={`${DOCKED_CLASS} ${CARD_DOCK_CLASS} mr-4 ml-auto w-[min(32.5rem,calc(100%-2rem))] ${DARK_CARD_CLASS}`}
    >
      <CookieMark className="size-20 text-sky-300" />
      <p className={`mt-3 ${NOTICE_TEXT_CLASS}`}>
        Accept all cookies lets us store small files on this device to count
        visits and show our offers. Necessary cookies only keeps just the ones
        the basket needs.
      </p>
      <PolicyRow surface="dark" />
      <AnswerPair
        accept={{ label: 'Accept all cookies', tone: 'sky' }}
        className="mt-2"
        dispatch={dispatch}
        first="accept"
        isStart
        reject={{ label: 'Necessary cookies only', tone: 'sky' }}
      />
      <ConsentButton
        opensChoices
        className="mt-2 w-full"
        onClick={() => {
          dispatch({ type: 'openPreferences' })
        }}
        tone="line"
      >
        Customise settings
      </ConsentButton>
    </section>
  )
}

/**
 * Cookie consent banner, Illustrated card with three choices: a dark card with a large drawn cookie, two buttons of one
 * fill (Accept all cookies and Necessary cookies only) and a quieter outlined Customise settings under them. The two
 * answers are named for what they do, and the drawing makes the notice known at a glance. Customise settings opens the
 * preference layer.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `cookie-consent-banner--illustrated-three-choice`.
 *
 * @param props - The state the specimen starts in: `closed` starts with no card.
 * @returns The sample shop with the card.
 *
 * @example
 * ```tsx
 * <IllustratedThreeChoice initialState="open" />
 * ```
 */
export default function IllustratedThreeChoice({
  initialState,
}: SpecimenProps): ReactElement {
  const consent = useConsent(CONFIG, initialState)
  return (
    <AppScreen inert={consent.isBlocked}>
      <ConsentPage
        config={CONFIG}
        consent={consent}
        notice={<IllustratedNotice consent={consent} />}
      />
    </AppScreen>
  )
}
