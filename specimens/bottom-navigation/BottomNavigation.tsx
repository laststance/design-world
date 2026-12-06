import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import { BARS, barsReducer, initialBarsState } from './bar-model.ts'
import { BARS_CLASS, BARS_GRID_CLASS, STATUS_CLASS } from './class-names.ts'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'
import { PhoneBar } from './PhoneBar.tsx'

/**
 * Bottom navigation, Three and five items: three phones, each with a working bottom bar of three to five top-level
 * places. Pressing, tapping or pressing Enter on an item moves the bar's current mark (the filled pill, the bold label
 * and `aria-current="page"`) and the title of the drawn screen above it; the third bar carries a count badge and a dot
 * badge with hidden words for a screen reader. A status line says what the last press did, and a key under the bars
 * holds each state of an item still and names it. Nothing leaves the page.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `bottom-navigation--states`. The
 * state a specimen starts in makes no difference to the bars, so it ignores it.
 *
 * @param props - The state the specimen starts in, which the bars do not use.
 * @returns The page with the three bars, the status line and the key of states.
 *
 * @example
 * ```tsx
 * <BottomNavigation initialState="closed" />
 * ```
 */
export default function BottomNavigation(_props: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(barsReducer, undefined, initialBarsState)
  return (
    <AppScreen hasRail={false}>
      <PopupDemoPage
        lead="A row of three to five top-level places at the bottom of a phone screen, in reach of the thumb. Press an item in any bar: the current mark moves with it."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Bottom navigation bar"
      >
        <div className={BARS_CLASS}>
          <div className={BARS_GRID_CLASS}>
            {BARS.map((bar) => (
              <PhoneBar
                bar={bar}
                current={state.current[bar.id]}
                key={bar.id}
                onPress={(destination) => {
                  dispatch({ type: 'press', bar: bar.id, destination })
                }}
              />
            ))}
          </div>
        </div>
        <p className={STATUS_CLASS} role="status">
          Last press: {state.message}
        </p>
      </PopupDemoPage>
    </AppScreen>
  )
}
