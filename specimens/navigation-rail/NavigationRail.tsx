import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/popup-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  COLLAPSED_RAIL_CLASS,
  COLLAPSED_WINDOW_CLASS,
  DESTINATION_LIST_CLASS,
  EXPANDED_RAIL_CLASS,
  EXPANDED_WINDOW_CLASS,
  FRAME_CLASS,
  PANE_CLASS,
  PANE_HEADING_CLASS,
  PANE_LIST_CLASS,
  PANE_ROW_CLASS,
  RAIL_SLOT_CLASS,
  RAIL_WINDOW_SUBJECT,
} from './class-names.ts'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'
import {
  DESTINATIONS,
  initialRailState,
  paneFor,
  railReducer,
} from './rail-model.ts'
import {
  ComposeButton,
  DESTINATION_LIST_ID,
  MenuButton,
  RailItem,
} from './rail-parts.tsx'

/**
 * Navigation rail, Workspace: a made-up workspace app with the vertical rail of top-level destinations beside its content
 * pane. The rail holds a menu button and a compose button in its top slot and five destinations, each an icon with a
 * label and an indicator for the current one; Inbox has a count badge, Files a dot, and Reports is off. Choosing a
 * destination changes the pane, and the menu button swaps the labels between under the icons (collapsed) and beside
 * them (expanded). For a reader who allows motion, the window in front of the rail opens and closes over 250 ms and the
 * pane follows it; the rail inside keeps the width of its form, so that nothing is squeezed on the way. Every item is a
 * button that says `aria-current="page"`; Tab walks them. Nothing is saved.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `navigation-rail--workspace`. The state it starts in is the rail's form: `open` is the expanded rail.
 *
 * @param props - The state the specimen starts in.
 * @returns The page with the rail, the pane, the status line and the key of states.
 *
 * @example
 * ```tsx
 * <NavigationRail initialState="open" />
 * ```
 */
export default function NavigationRail({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    railReducer,
    initialState === 'open',
    initialRailState,
  )
  const pane = paneFor(state.selected)

  return (
    <AppScreen>
      <PopupDemoPage
        lead="Press a destination to change the pane, and Menu to move the labels from under the icons to beside them. Reports is off on this plan and says so when it is pressed. Nothing is saved."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Workspace"
      >
        <div className={FRAME_CLASS}>
          <div className={RAIL_SLOT_CLASS}>
            <div
              className={
                state.isExpanded
                  ? EXPANDED_WINDOW_CLASS
                  : COLLAPSED_WINDOW_CLASS
              }
              {...RAIL_WINDOW_SUBJECT}
            >
              <nav
                aria-label="Main"
                className={
                  state.isExpanded ? EXPANDED_RAIL_CLASS : COLLAPSED_RAIL_CLASS
                }
              >
                <MenuButton
                  isExpanded={state.isExpanded}
                  onPress={() => {
                    dispatch({ type: 'toggle' })
                  }}
                />
                <ComposeButton
                  isExpanded={state.isExpanded}
                  onPress={() => {
                    dispatch({ type: 'compose' })
                  }}
                />
                <ul className={DESTINATION_LIST_CLASS} id={DESTINATION_LIST_ID}>
                  {DESTINATIONS.map((destination) => (
                    <RailItem
                      destination={destination}
                      isExpanded={state.isExpanded}
                      isSelected={destination.id === state.selected}
                      key={destination.id}
                      onPress={() => {
                        dispatch({ type: 'select', id: destination.id })
                      }}
                    />
                  ))}
                </ul>
              </nav>
            </div>
          </div>
          <section aria-labelledby="rail-pane-heading" className={PANE_CLASS}>
            <h2 className={PANE_HEADING_CLASS} id="rail-pane-heading">
              {pane.heading}
            </h2>
            <ul className={PANE_LIST_CLASS}>
              {pane.rows.map((row) => (
                <li className={PANE_ROW_CLASS} key={row}>
                  {row}
                </li>
              ))}
            </ul>
          </section>
        </div>
        <p className={STATUS_LINE_CLASS} role="status">
          <span className={STATUS_LABEL_CLASS}>Last press: </span>
          {state.message}
        </p>
      </PopupDemoPage>
    </AppScreen>
  )
}
