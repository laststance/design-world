import { Menu } from '@base-ui/react/menu'
import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  MENU_ITEM_CLASS,
  MENU_POPUP_CLASS,
  MENU_SEPARATOR_CLASS,
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/popup-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'

import {
  accountReducer,
  avatarNameOf,
  initialAccountState,
  PERSON,
  PLACE_ITEMS,
} from './account-model.ts'
import {
  AVATAR_CLASS,
  HEADER_CLASS,
  HEADER_EMAIL_CLASS,
  HEADER_NAME_CLASS,
  PAGE_BODY_CLASS,
  SIGN_IN_CLASS,
  TOP_BAR_CLASS,
} from './class-names.ts'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'

/** The gap between the avatar and its panel, in pixels. */
const MENU_GAP_PX = 8

/**
 * Account menu, Top bar: the top bar of a sample app with a round avatar button at its end. A click, a tap, Enter or
 * Space opens a panel that hangs from the avatar's right edge: the signed-in name and address as plain text, then
 * Profile, Settings and Help centre, and last Sign out. Hovering the avatar opens nothing. Sign out swaps the avatar for
 * a Sign in button, and Sign in brings the avatar back. The person is made up and nothing is sent.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `account-menu--top-bar`. The state
 * a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the sample app, its status line and the key of states.
 *
 * @example
 * ```tsx
 * <TopBar />
 * ```
 */
export default function TopBar(): ReactElement {
  const [state, dispatch] = useReducer(
    accountReducer,
    undefined,
    initialAccountState,
  )
  return (
    <AppScreen>
      <PopupDemoPage
        lead="Click the avatar, or Tab to it and press Enter. The person is made up and nothing is sent."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="App with an account menu"
      >
        <div className={TOP_BAR_CLASS}>
          <span className="text-sm font-semibold text-neutral-50">
            Sample app
          </span>
          {state.isSignedIn ? (
            <Menu.Root>
              <Menu.Trigger className={AVATAR_CLASS} data-specimen-start="">
                <span aria-hidden="true">{PERSON.initials}</span>
                <span className="sr-only">{avatarNameOf()}</span>
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner align="end" sideOffset={MENU_GAP_PX}>
                  <Menu.Popup
                    className={MENU_POPUP_CLASS}
                    data-specimen-overlay=""
                  >
                    <Menu.Group>
                      <Menu.GroupLabel className={HEADER_CLASS}>
                        <span className={HEADER_NAME_CLASS}>{PERSON.name}</span>
                        <span className={HEADER_EMAIL_CLASS}>
                          {PERSON.email}
                        </span>
                      </Menu.GroupLabel>
                      <Menu.Separator className={MENU_SEPARATOR_CLASS} />
                      {PLACE_ITEMS.map((place) => (
                        <Menu.Item
                          className={MENU_ITEM_CLASS}
                          key={place.id}
                          onClick={() => {
                            dispatch({ type: 'open-place', id: place.id })
                          }}
                        >
                          {place.label}
                        </Menu.Item>
                      ))}
                      <Menu.Separator className={MENU_SEPARATOR_CLASS} />
                      <Menu.Item
                        className={MENU_ITEM_CLASS}
                        onClick={() => {
                          dispatch({ type: 'sign-out' })
                        }}
                      >
                        Sign out
                      </Menu.Item>
                    </Menu.Group>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          ) : (
            <button
              className={SIGN_IN_CLASS}
              data-specimen-start=""
              onClick={() => {
                dispatch({ type: 'sign-in' })
              }}
              type="button"
            >
              Sign in
            </button>
          )}
        </div>
        <p className={PAGE_BODY_CLASS}>The page of the app stands here.</p>
        <p className={STATUS_LINE_CLASS} role="status">
          <span className={STATUS_LABEL_CLASS}>Last choice: </span>
          {state.message}
        </p>
      </PopupDemoPage>
    </AppScreen>
  )
}
