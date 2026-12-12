import { useReducer, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { KeyList } from '../shared/KeyList.tsx'
import type { KeyRow } from '../shared/KeyList.tsx'
import {
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/popup-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import { AppIcon } from './AppIcon.tsx'
import {
  BACK_BUTTON_CLASS,
  CARD_LABEL_CLASS,
  CARD_SCREEN_CLASS,
  HOME_LAYOUT_CLASS,
  HOME_PANEL_CLASS,
  ICON_GRID_CLASS,
  SCREEN_CARD_CLASS,
} from './class-names.ts'
import {
  HOME_APPS,
  initialHomeScreenState,
  reduceHomeScreen,
  screenNameOf,
} from './home-screen-model.ts'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'

/** The ways to open the quick actions and what the menu takes, for the list of keys under the home screen. */
const KEY_ROWS: readonly KeyRow[] = [
  {
    keys: 'Right click',
    words: 'On an icon: the quick actions open beside the pointer.',
  },
  {
    keys: 'Long press',
    words:
      'On an icon with a finger: hold for half a second without moving, and they open under the finger.',
  },
  {
    keys: 'Shift + F10, Menu',
    words:
      "On a focused icon: the keyboard's way to the quick actions, since Enter opens the app.",
  },
  {
    keys: 'Enter, Space',
    words: 'On a focused icon: open the app itself, on its start screen.',
  },
  {
    keys: 'Up, Down, Home, End',
    words: 'In the quick actions: move the highlight; a typed letter jumps.',
  },
  {
    keys: 'Enter, Escape',
    words:
      'Choose a shortcut, or close the menu with the focus back on the icon.',
  },
]

/**
 * App shortcut, Home screen: six made-up apps on a home screen. Four of them offer three or four shortcuts that open from
 * the icon itself, before the app runs: a right click, a long press or Shift+F10 on the focused icon opens a menu of
 * them, and choosing one starts the app on that action's own screen. One app offers none, and one is still updating, so it
 * takes the focus but opens nothing. The card beside the screen says which screen the phone shows, and the line under says
 * what the last press did.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `app-shortcut--home-screen`. The open
 * state starts with the quick actions of the first app already out.
 *
 * @param props - The state the specimen starts in.
 * @returns The page with the home screen, the screen card, the result line, the list of keys and the key of states.
 *
 * @example
 * ```tsx
 * <HomeScreen initialState="open" />
 * ```
 */
export default function HomeScreen({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    reduceHomeScreen,
    undefined,
    initialHomeScreenState,
  )
  // The element inside the page's main that the menus are drawn into
  const [popupHost, setPopupHost] = useState<HTMLDivElement | null>(null)
  return (
    <AppScreen>
      <div className="contents" ref={setPopupHost}>
        <PopupDemoPage
          lead="Right click an icon, hold a finger on it, or Tab to it and press Shift+F10. Nothing is installed: the card says which screen would show."
          states={NAMED_STATES}
          statesIntro={STATES_INTRO}
          title="Phone: home screen"
        >
          <div className={HOME_LAYOUT_CLASS}>
            <div
              className={HOME_PANEL_CLASS}
              data-own-shape="a phone home screen's own rounded frame"
            >
              <div className={ICON_GRID_CLASS}>
                {/* The icons wait until the host element exists, so that no menu is ever drawn outside it */}
                {popupHost === null
                  ? null
                  : HOME_APPS.map((app, index) => (
                      <AppIcon
                        app={app}
                        host={popupHost}
                        isFirst={index === 0}
                        isStartOpen={index === 0 && initialState === 'open'}
                        key={app.id}
                        onLaunch={(appId) => {
                          dispatch({ type: 'launch', appId })
                        }}
                        onShortcut={(appId, actionId) => {
                          dispatch({ type: 'shortcut', appId, actionId })
                        }}
                      />
                    ))}
              </div>
            </div>
            <section aria-label="Screen now" className={SCREEN_CARD_CLASS}>
              <p className={CARD_LABEL_CLASS}>Screen now</p>
              <p className={CARD_SCREEN_CLASS}>{screenNameOf(state)}</p>
              <button
                className={BACK_BUTTON_CLASS}
                disabled={state.openAppId === null}
                onClick={() => {
                  dispatch({ type: 'home' })
                }}
                type="button"
              >
                Back to the home screen
              </button>
            </section>
          </div>
          <p className={STATUS_LINE_CLASS} role="status">
            <span className={STATUS_LABEL_CLASS}>Last result: </span>
            {state.message}
          </p>
          <KeyList heading="Keys" rows={KEY_ROWS} />
        </PopupDemoPage>
      </div>
    </AppScreen>
  )
}
