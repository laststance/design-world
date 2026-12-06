import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import { DOCKED_CLASS } from './class-names.ts'
import type { ConsentConfig } from './consent-config.ts'
import { ConsentButton } from './ConsentButton.tsx'
import { ConsentPage } from './ConsentPage.tsx'
import { PolicyRow } from './PolicyRow.tsx'
import { useConsent } from './use-consent.ts'
import type { NoticeProps } from './use-consent.ts'

/** What this variant says of itself: no refusal on the first layer, so refusing costs two presses. */
const CONFIG: ConsentConfig = {
  variantId: 'cookie-consent-banner--three-column-bar',
  entry: 'first',
  blocksPage: false,
  hasPreferenceDialog: true,
  cost: 'Accepting takes 1 press. Refusing takes 2: More options, then Reject all. The first layer has no refusal.',
  key: {
    tone: 'indigo',
    label: 'Accept all',
    surface: 'light',
    hasSwitches: false,
  },
}

/** The bar's surface: a light grey strip across the window, which scrolls inside itself when it would fill more than 45% of the window. */
const BAR_CLASS =
  'bottom-0 max-h-[45dvh] overflow-y-auto border-t border-neutral-300 bg-neutral-100 text-neutral-900 shadow-[0_-8px_32px_rgb(0_0_0/0.35)]'

/** The columns of the bar: one on a phone, two from 768px, three of text and the buttons from 1280px. */
const COLUMNS_CLASS =
  'mx-auto grid w-full max-w-7xl gap-x-8 gap-y-2 px-4 py-3 md:grid-cols-2 md:px-6 md:max-xl:[&>:nth-child(3)]:col-span-2 xl:grid-cols-[1fr_1fr_1fr_11rem]'

/** One column of the bar's text. */
const COLUMN_TEXT_CLASS = 'text-sm leading-relaxed text-pretty text-neutral-800'

/**
 * The bar: a long message cut into three short columns (what is stored, where to read more, how the choice is shared)
 * so that the bar stays low on a wide window, and two buttons of one fill stacked at the right, Accept all and More
 * options. There is no refusal here: More options opens the preference layer, which has one. Where the bar is taller than
 * 45% of the window and scrolls, the two buttons stay pinned at its foot, so that the answers are never below the fold.
 *
 * @param props - The notice's state and dispatcher.
 * @returns The bar, docked to the foot of the window and as wide as it.
 */
function ColumnsBar({ consent }: NoticeProps): ReactElement {
  const { dispatch } = consent
  return (
    <section
      aria-label="Cookie notice"
      className={`${DOCKED_CLASS} ${BAR_CLASS}`}
    >
      <div className={COLUMNS_CLASS}>
        <p className={COLUMN_TEXT_CLASS}>
          <strong className="font-semibold">About cookies on this site.</strong>{' '}
          Some cookies are needed to keep your basket. With your consent we
          would also count visits and show our offers on other sites.
        </p>
        <div>
          <p className={COLUMN_TEXT_CLASS}>
            The cookie policy lists every cookie, what it is for and how long it
            stays.
          </p>
          <PolicyRow surface="light" />
        </div>
        <p className={COLUMN_TEXT_CLASS}>
          Your choice is shared by every Pellwick page: the shop, the recipes
          and the baking club.
        </p>
        <div className="sticky bottom-0 -my-2 grid content-start gap-2 bg-neutral-100 py-2 md:col-span-2 xl:col-span-1">
          <ConsentButton
            isStart
            onClick={() => {
              dispatch({ type: 'accept' })
            }}
            tone="indigo"
          >
            Accept all
          </ConsentButton>
          <ConsentButton
            onClick={() => {
              dispatch({ type: 'openPreferences' })
            }}
            tone="indigo"
          >
            More options
          </ConsentButton>
        </div>
      </div>
    </section>
  )
}

/**
 * Cookie consent banner, Wide bar in three columns: a bar across the foot of the window whose long message is cut into
 * three short columns, so that it stays low on a wide window and falls to one column on a phone. Accept all and More
 * options are two buttons of one fill stacked at the right. The first layer has no refusal: a reader who wants to
 * refuse presses More options and then Reject all, which costs one press more than accepting.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `cookie-consent-banner--three-column-bar`.
 *
 * @param props - The state the specimen starts in: `closed` starts with no bar.
 * @returns The sample shop with the bar.
 *
 * @example
 * ```tsx
 * <ThreeColumnBar initialState="open" />
 * ```
 */
export default function ThreeColumnBar({
  initialState,
}: SpecimenProps): ReactElement {
  const consent = useConsent(CONFIG, initialState)
  return (
    <AppScreen inert={consent.isBlocked}>
      <ConsentPage
        config={CONFIG}
        consent={consent}
        notice={<ColumnsBar consent={consent} />}
      />
    </AppScreen>
  )
}
