import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'

import { BARS, barsReducer, initialBarsState } from './bar-model.ts'
import { BARS_CLASS, BARS_GRID_CLASS, STATUS_CLASS } from './class-names.ts'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'
import { PhoneBar } from './PhoneBar.tsx'

/**
 * Bottom navigation, Three and five items: three phones, each with a working bottom bar that holds the app's three,
 * four or five main places. Pressing, tapping or pressing Enter on an item moves the bar's current mark (the filled pill, the bold label
 * and `aria-current="page"`) and the title of the drawn screen above it; the third bar carries a count badge and a dot
 * badge with hidden words for a screen reader. A status line says what the last press did, and a key under the bars
 * holds each state of an item still and names it. Nothing leaves the page.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `bottom-navigation--states`. The
 * state a specimen starts in makes no difference to the bars, so it takes no props.
 *
 * @returns The page with the three bars, the status line and the key of states.
 *
 * @example
 * ```tsx
 * <BottomNavigation />
 * ```
 */
export default function BottomNavigation(): ReactElement {
  const [state, dispatch] = useReducer(barsReducer, undefined, initialBarsState)
  return (
    <AppScreen hasRail={false}>
      <PopupDemoPage
        lead="A row of the app's main places, three, four or five of them, along the foot of a phone screen where the thumb reaches. Press an item in any bar: the current mark moves with it."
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
