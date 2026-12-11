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

/** The bar's surface: a light grey strip across the window, capped at 45% of the window so the two buttons stay in view while the text scrolls above them. */
const BAR_CLASS =
  'bottom-0 flex max-h-[45dvh] flex-col border-t border-neutral-300 bg-neutral-100 text-neutral-900 shadow-[0_-8px_32px_rgb(0_0_0/0.35)]'

/** The bar's outer layout: text stacked over the buttons below 1280px, and three columns beside the buttons from 1280px. */
const BAR_INNER_CLASS =
  'mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col xl:grid xl:grid-cols-[1fr_11rem] xl:items-start xl:gap-x-8 xl:px-6 xl:py-3'

/**
 * The scrolling text columns: one on a phone, two from 768px, three from 1280px. A CSS scroll shadow (`local` covers
 * over `scroll` shadows) draws a fade at the lower edge only while more lines wait below, and clears once the reader
 * reaches the end.
 */
const TEXT_SCROLL_CLASS =
  'grid min-h-0 flex-1 gap-x-8 gap-y-2 overflow-y-auto bg-neutral-100 bg-no-repeat px-4 pt-3 pb-2 [background-attachment:local,local,scroll,scroll] [background-image:linear-gradient(var(--color-neutral-100)_35%,transparent),linear-gradient(transparent,var(--color-neutral-100)_65%),linear-gradient(rgb(0_0_0/0.14),transparent),linear-gradient(to_top,rgb(0_0_0/0.18),transparent)] [background-position:0_0,0_100%,0_0,0_100%] [background-size:100%_36px,100%_36px,100%_14px,100%_18px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-900 md:grid-cols-2 md:px-6 md:max-xl:[&>:nth-child(3)]:col-span-2 xl:grid-cols-3 xl:overflow-visible xl:[background-image:none] xl:p-0'

/** The two stacked buttons: pinned under the scrolling text below 1280px and beside the three columns from 1280px. */
const ACTIONS_CLASS =
  'grid shrink-0 content-start gap-2 border-t border-neutral-200 bg-neutral-100 px-4 py-2 md:px-6 xl:border-t-0 xl:p-0'

/** One column of the bar's text. */
const COLUMN_TEXT_CLASS = 'text-sm leading-relaxed text-pretty text-neutral-800'

/**
 * The bar: a long message cut into three short columns (what is stored, where to read more, how the choice is shared)
 * so that the bar stays low on a wide window, and two buttons of one fill stacked at the right, Accept all and More
 * options. There is no refusal here: More options opens the preference layer, which has one. Where the bar is taller than
 * 45% of the window, the text columns scroll above the pinned buttons with a scroll shadow at the edge while more lines
 * wait below, so that the answers are never below the fold.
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
      <div className={BAR_INNER_CLASS}>
        <div className={TEXT_SCROLL_CLASS}>
          <p className={COLUMN_TEXT_CLASS}>
            <strong className="font-semibold">
              About cookies on this site.
            </strong>{' '}
            Some cookies are needed to keep your basket. With your consent we
            would also count visits and show our offers on other sites.
          </p>
          <div>
            <p className={COLUMN_TEXT_CLASS}>
              The cookie policy lists every cookie, what it is for and how long
              it stays.
            </p>
            <PolicyRow surface="light" />
          </div>
          <p className={COLUMN_TEXT_CLASS}>
            Your choice is shared by every Pellwick page: the shop, the recipes
            and the baking club.
          </p>
        </div>
        <div className={ACTIONS_CLASS}>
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
            opensChoices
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
