import { Menubar } from '@base-ui/react/menubar'
import { useReducer, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/popup-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'

import { ActionItems } from './ActionItems.tsx'
import { BarMenu } from './BarMenu.tsx'
import {
  MENU_BAR_CLASS,
  NOTE_CLASS,
  RULER_CLASS,
  TITLE_STRIP_CLASS,
  WINDOW_CLASS,
} from './class-names.ts'
import {
  EDIT_ROWS,
  everyMessage,
  FILE_ROWS,
  initialMenuBarState,
  menuBarReducer,
  textClassOf,
} from './menu-bar-model.ts'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'
import { ViewItems } from './ViewItems.tsx'

/**
 * Menu bar: a made-up notes window with a strip of three words, File, Edit and View, under its title. Each word opens a
 * menu. The Left and Right arrows move between the words, the Down arrow opens a menu, and while one menu is open the
 * pointer or the Right arrow switches to the next one, with the first item lit. Items that act close the menu; the ruler
 * checkbox and the three text sizes keep it open and change the note under the bar. Nothing is saved or closed: the
 * status line, which stands above the window so that no open menu covers it, says what a choice would have done.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `menu-bar--notes-window`. The state
 * a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the window, its menu bar, the status line and the key of states.
 *
 * @example
 * ```tsx
 * <MenuBar />
 * ```
 */
export default function MenuBar(): ReactElement {
  const [state, dispatch] = useReducer(
    menuBarReducer,
    undefined,
    initialMenuBarState,
  )
  // The element inside the main area that the menus are drawn into
  const [popupHost, setPopupHost] = useState<HTMLDivElement | null>(null)
  // The bar, whose words a Left or a Right arrow in an open menu hands the reader over to
  const barRef = useRef<HTMLDivElement | null>(null)
  return (
    <AppScreen>
      <div className="contents" ref={setPopupHost}>
        <PopupDemoPage
          lead="Open a menu with the mouse, a finger or the keyboard. Nothing is saved or closed: the line above the window says what a choice would have done."
          states={NAMED_STATES}
          statesIntro={STATES_INTRO}
          title="Notes window"
        >
          {/* The status line stands above the window's bar, where no open menu can cover it. It lies in one cell over
              an unseen copy of each sentence it can say, so that a longer one moves nothing below it on a phone */}
          <div className="grid">
            {everyMessage().map((sentence) => (
              <span
                aria-hidden="true"
                className={`${STATUS_LINE_CLASS} invisible col-start-1 row-start-1 before:font-medium before:content-['Last_choice:_'] after:content-[attr(data-sentence)]`}
                data-sentence={sentence}
                key={sentence}
              />
            ))}
            <p
              className={`${STATUS_LINE_CLASS} col-start-1 row-start-1`}
              role="status"
            >
              <span className={STATUS_LABEL_CLASS}>Last choice: </span>
              {state.message}
            </p>
          </div>
          <div className={WINDOW_CLASS}>
            <div aria-hidden="true" className={TITLE_STRIP_CLASS}>
              Trip notes
            </div>
            <Menubar aria-label="Notes" className={MENU_BAR_CLASS} ref={barRef}>
              <BarMenu
                barRef={barRef}
                isStart
                label="File"
                popupHost={popupHost}
              >
                <ActionItems
                  onChoose={(label) => {
                    dispatch({ type: 'choose', label })
                  }}
                  rows={FILE_ROWS}
                />
              </BarMenu>
              <BarMenu barRef={barRef} label="Edit" popupHost={popupHost}>
                <ActionItems
                  onChoose={(label) => {
                    dispatch({ type: 'choose', label })
                  }}
                  rows={EDIT_ROWS}
                />
              </BarMenu>
              <BarMenu barRef={barRef} label="View" popupHost={popupHost}>
                <ViewItems onEvent={dispatch} state={state} />
              </BarMenu>
            </Menubar>
            {/* The ruler stands above the note only while the checkbox item is ticked */}
            {state.showRuler ? (
              <div aria-hidden="true" className={RULER_CLASS} />
            ) : null}
            <div className={`${NOTE_CLASS} ${textClassOf(state.textSize)}`}>
              <h2 className="font-semibold text-neutral-50">Packing list</h2>
              <p>Tent, two sleeping bags, a small stove and enough water.</p>
              <p>Check the weather on the morning of the trip.</p>
            </div>
          </div>
        </PopupDemoPage>
      </div>
    </AppScreen>
  )
}
