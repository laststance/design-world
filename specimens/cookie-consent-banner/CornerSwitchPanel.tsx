import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  CARD_DOCK_CLASS,
  DOCKED_CLASS,
  SCROLL_SHADOW_ON_WHITE_CLASS,
} from './class-names.ts'
import type { ConsentConfig } from './consent-config.ts'
import { PURPOSES } from './consent-model.ts'
import { ConsentButton } from './ConsentButton.tsx'
import { ConsentPage } from './ConsentPage.tsx'
import { PolicyRow } from './PolicyRow.tsx'
import { PurposeRow } from './PurposeRow.tsx'
import { useConsent } from './use-consent.ts'
import type { NoticeProps } from './use-consent.ts'

/** What this variant says of itself: the choices are the first layer, and doing nothing but pressing Accept selection refuses all. */
const CONFIG: ConsentConfig = {
  variantId: 'cookie-consent-banner--corner-switch-panel',
  entry: 'first',
  blocksPage: false,
  hasPreferenceDialog: false,
  cost: 'Accepting takes 1 press. Refusing takes 1: Accept selection with the switches left as they start, off.',
  key: {
    tone: 'ink',
    label: 'Accept all',
    surface: 'light',
    hasSwitches: true,
  },
}

/** The purposes the panel lists: the necessary one, fixed on, and the two that matter most. */
const PANEL_PURPOSES = PURPOSES.filter(
  (purpose) => purpose.id !== 'preferences',
)

/** The panel's surface: white, with the radius of a panel, as tall as the window allows. */
const PANEL_CLASS =
  'flex max-h-[calc(100dvh-2rem)] w-[min(22.5rem,calc(100%-2rem))] flex-col rounded-[24px] border border-neutral-300 bg-white text-neutral-900 shadow-[0_16px_48px_rgb(0_0_0/0.55)]'

/**
 * The panel: a heading, a locked-on row for the necessary cookies and off switches for the others, two link rows, and
 * two full-width buttons at the foot, Accept selection (outlined) above Accept all (filled). Only the middle scrolls,
 * so the buttons stay in reach in a short window.
 *
 * @param props - The notice's state and dispatcher.
 * @returns The panel, docked to the bottom right of the window.
 */
function SwitchPanel({ consent }: NoticeProps): ReactElement {
  const { dispatch } = consent
  return (
    <section
      aria-label="Cookie notice"
      className={`${DOCKED_CLASS} ${CARD_DOCK_CLASS} mr-4 ml-auto ${PANEL_CLASS}`}
    >
      <h2 className="shrink-0 border-b border-neutral-200 px-4 py-3 text-lg font-semibold">
        Cookies
      </h2>
      <div
        className={`min-h-0 flex-1 overflow-y-auto scroll-py-4 px-4 py-2 ${SCROLL_SHADOW_ON_WHITE_CLASS}`}
      >
        <ul>
          {PANEL_PURPOSES.map((purpose) => (
            <PurposeRow
              consent={consent}
              isStart={purpose.id === 'necessary'}
              key={purpose.id}
              purpose={purpose}
            />
          ))}
        </ul>
        <PolicyRow surface="light">Read the privacy statement</PolicyRow>
        <PolicyRow surface="light">Read the cookie policy</PolicyRow>
      </div>
      <div className="grid shrink-0 gap-2 border-t border-neutral-200 p-4">
        <ConsentButton
          onClick={() => {
            dispatch({ type: 'save' })
          }}
          tone="inkLine"
        >
          Accept selection
        </ConsentButton>
        <ConsentButton
          onClick={() => {
            dispatch({ type: 'accept' })
          }}
          tone="ink"
        >
          Accept all
        </ConsentButton>
      </div>
    </section>
  )
}

/**
 * Cookie consent banner, Corner panel with switches: the choices are the first layer. A white panel in the corner lists
 * the necessary cookies with a switch that is fixed on, and analytics and marketing with switches that start off, over
 * two full-width buttons, Accept selection (outlined) and Accept all (filled). A reader who touches nothing and presses
 * Accept selection has refused everything optional.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `cookie-consent-banner--corner-switch-panel`.
 *
 * @param props - The state the specimen starts in: `closed` starts with no panel.
 * @returns The sample shop with the panel.
 *
 * @example
 * ```tsx
 * <CornerSwitchPanel initialState="open" />
 * ```
 */
export default function CornerSwitchPanel({
  initialState,
}: SpecimenProps): ReactElement {
  const consent = useConsent(CONFIG, initialState)
  return (
    <AppScreen inert={consent.isBlocked}>
      <ConsentPage
        config={CONFIG}
        consent={consent}
        notice={<SwitchPanel consent={consent} />}
      />
    </AppScreen>
  )
}
