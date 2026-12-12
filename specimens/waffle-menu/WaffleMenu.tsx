import { Popover } from '@base-ui/react/popover'
import { useEffect, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { INERT_RADIO_ROW_CLASS } from '../shared/radio-row-class-names.ts'
import { RadioRow } from '../shared/RadioRow.tsx'
import { returnFocusAfterClose } from '../shared/return-focus.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  APP_MARK_CLASS,
  HEADER_CLASS,
  PANEL_CLASS,
  POSITIONER_CLASS,
  WAFFLE_BUTTON_CLASS,
} from './class-names.ts'
import { PanelBody } from './PanelBody.tsx'
import { StateKey } from './StateKey.tsx'
import { StatusPanel } from './StatusPanel.tsx'
import {
  appOf,
  initialWaffleState,
  LOADING_MS,
  phaseOf,
  SCENARIO_CHOICES,
  waffleReducer,
} from './waffle-model.ts'
import { WaffleDots } from './WaffleDots.tsx'

/**
 * Waffle menu: a top bar in a fake application with a button of nine dots, named "Apps", that shows every app of the
 * workspace in a Base UI popover (a dialog that is not a `menu`: its tiles are destinations). The panel holds
 * nine tiles, three to a row, each a picture with the app's one-word label under it. By mouse or finger a press on the button opens it and a
 * press outside closes it. By keyboard Enter or Space opens it, focus goes to the first tile, the arrow keys, Home and
 * End move over the grid, Enter opens a tile, and Escape closes the panel and puts focus back on the button. A pale
 * circle stays behind the button for as long as the panel is out. The current app is marked, a locked app says so when it is pressed, a slow
 * network shows placeholders of the same size, and a workspace with no apps says "No apps yet". On a phone the panel
 * stays inside the screen. A key under the page names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `waffle-menu--app-launcher`. The
 * state a specimen starts in decides whether the panel starts open.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with its top bar, its panel and its key.
 *
 * @example
 * ```tsx
 * <WaffleMenu initialState="open" />
 * ```
 */
export default function WaffleMenu({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    waffleReducer,
    initialState,
    initialWaffleState,
  )
  const { isOpen, status } = state
  const buttonRef = useRef<HTMLButtonElement>(null)

  // On a slow network the apps arrive a moment after the panel opens, and not at all if the panel closes first
  useEffect(() => {
    // Only a panel that waits for its apps starts the timer
    if (!isOpen || status !== 'loading') {
      return undefined
    }
    const timer = setTimeout(() => {
      dispatch({ type: 'loaded' })
    }, LOADING_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [isOpen, status])

  return (
    <AppScreen>
      <header className={HEADER_CLASS}>
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className={APP_MARK_CLASS} />
          <div className="min-w-0">
            <p className="text-xs text-neutral-400">Current app</p>
            <h1 className="truncate text-lg font-semibold text-neutral-50">
              {appOf(state.currentAppId).name}
            </h1>
          </div>
        </div>
        <Popover.Root
          onOpenChange={(open) => {
            dispatch({ type: 'open-change', isOpen: open })
          }}
          // A press on empty space moves the focus to the screen's scrolling area: once the panel is gone the button gets it back
          onOpenChangeComplete={(open) => {
            returnFocusAfterClose(open, buttonRef.current)
          }}
          open={isOpen}
        >
          <Popover.Trigger
            aria-label="Apps"
            className={WAFFLE_BUTTON_CLASS}
            data-specimen-start=""
            ref={buttonRef}
          >
            <WaffleDots />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner
              align="end"
              className={POSITIONER_CLASS}
              collisionPadding={8}
              sideOffset={8}
            >
              <Popover.Popup className={PANEL_CLASS} data-specimen-overlay="">
                <PanelBody
                  currentAppId={state.currentAppId}
                  onChoose={(appId) => {
                    dispatch({ type: 'choose', appId })
                  }}
                  status={status}
                />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </header>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
        <StatusPanel message={state.message} phaseName={phaseOf(state)} />
        {/* The open panel lies over the page, and the choice under it waits, as the page behind a dialog does: dimmed, with the default cursor */}
        <div className={INERT_RADIO_ROW_CLASS} inert={isOpen}>
          <RadioRow
            choices={SCENARIO_CHOICES}
            label="Network"
            onChange={(scenario) => {
              dispatch({ type: 'scenario', scenario })
            }}
            value={state.scenario}
          />
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
