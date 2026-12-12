import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  CARD_DOCK_CLASS,
  DOCKED_CLASS,
  LIGHT_CARD_CLASS,
} from './class-names.ts'
import type { ConsentConfig } from './consent-config.ts'
import { ConsentButton } from './ConsentButton.tsx'
import { ConsentPage } from './ConsentPage.tsx'
import { PolicyRow } from './PolicyRow.tsx'
import { useConsent } from './use-consent.ts'
import type { NoticeProps } from './use-consent.ts'

/** What this variant says of itself: three answers at one size, the way to choices among them, and a refusal one press away. */
const CONFIG: ConsentConfig = {
  variantId: 'cookie-consent-banner--three-button-card',
  entry: 'first',
  blocksPage: false,
  hasPreferenceDialog: true,
  cost: 'Accepting takes 1 press. Refusing takes 1: Reject all. Customise opens the choices by purpose.',
  key: {
    tone: 'indigo',
    label: 'Accept all',
    surface: 'light',
    hasSwitches: false,
  },
}

/**
 * The card: one sentence, the policy on a row of its own, and Customise, Reject all and Accept all in one row of equal
 * buttons. Only the fill marks Accept all as the main action; Reject all keeps the same size and a full border.
 *
 * @param props - The notice's state and dispatcher.
 * @returns The card, docked to the bottom centre of the window.
 */
function ThreeButtonNotice({ consent }: NoticeProps): ReactElement {
  const { dispatch } = consent
  return (
    <section
      aria-label="Cookie notice"
      className={`${DOCKED_CLASS} ${CARD_DOCK_CLASS} mx-auto w-[min(33.75rem,calc(100%-2rem))] ${LIGHT_CARD_CLASS}`}
    >
      <p className="text-base leading-relaxed text-pretty">
        Pellwick Bakery uses cookies to keep your basket and, if you allow it,
        to learn which pages are slow or unclear. You choose what happens next.
      </p>
      <PolicyRow surface="light" />
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        <ConsentButton
          opensChoices
          isStart
          onClick={() => {
            dispatch({ type: 'openPreferences' })
          }}
          tone="indigoLine"
        >
          Customise
        </ConsentButton>
        <ConsentButton
          onClick={() => {
            dispatch({ type: 'reject' })
          }}
          tone="indigoLine"
        >
          Reject all
        </ConsentButton>
        <ConsentButton
          onClick={() => {
            dispatch({ type: 'accept' })
          }}
          tone="indigo"
        >
          Accept all
        </ConsentButton>
      </div>
    </section>
  )
}

/**
 * Cookie consent banner, Card with three equal buttons: a light card with one sentence and three buttons of one size in
 * a row, Customise, Reject all and Accept all. Only the fill marks the main action, so that the refusal is one press and
 * as easy to find as the acceptance, and Customise opens the preference layer. At the width of a phone the three
 * buttons stack.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `cookie-consent-banner--three-button-card`.
 *
 * @param props - The state the specimen starts in: `closed` starts with no card.
 * @returns The sample shop with the card.
 *
 * @example
 * ```tsx
 * <ThreeButtonCard initialState="open" />
 * ```
 */
export default function ThreeButtonCard({
  initialState,
}: SpecimenProps): ReactElement {
  const consent = useConsent(CONFIG, initialState)
  return (
    <AppScreen inert={consent.isBlocked}>
      <ConsentPage
        config={CONFIG}
        consent={consent}
        notice={<ThreeButtonNotice consent={consent} />}
      />
    </AppScreen>
  )
}
