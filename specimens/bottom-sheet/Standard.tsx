import { Drawer } from '@base-ui/react/drawer'
import { useId, useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { handFocus } from '../shared/hand-focus.ts'
import { StatusLine } from '../shared/OpenerList.tsx'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  SNAP_POINT_OF_DETENT,
  TRAILS,
  bottomSheetReducer,
  closeWayOf,
  detentOfSnapPoint,
  initialBottomSheetState,
  snapPointsOf,
  trailById,
} from './bottom-sheet-model.ts'
import {
  MAP_CLASS,
  PIN_CLASS,
  STANDARD_POPUP_CLASS,
  STANDARD_VIEWPORT_CLASS,
} from './class-names.ts'
import { namedStatesOf, statesIntroOf } from './named-states.tsx'
import { SheetBody } from './SheetBody.tsx'

/** The snap points of a standard sheet: peek height, half height and full height. */
const SNAP_POINTS = snapPointsOf('standard')

/** The key of states of a standard sheet, built once. */
const STATES = namedStatesOf('standard')

/** Where each pin stands on the map, by the trail's place in the list; none touches another at 390 px. */
const PIN_PLACES = ['top-4 left-4', 'top-20 left-12', 'top-8 right-4'] as const

/** The room kept under the page while the sheet is open, so that the end of the page can scroll above the sheet. */
const SHEET_ROOM_CLASS = 'h-[26rem] shrink-0'

/**
 * Bottom sheet, Standard: a made-up trail map with a pin for each trail. A pin raises a standard bottom sheet that is
 * not modal: the map stays lit and usable, pressing another pin changes what the sheet shows, a press outside does not
 * close it, and focus is not pulled into it. The sheet rests at peek, half or full height; a drag moves it between
 * them, and below the lowest height closes it. The handle is a 96 by 44 px bar for the pointer; the Expand button
 * beside the title and its arrow keys do the same for a reader with no pointer, and Close and Escape close it and give
 * the focus to the pin of the trail it showed. Nothing real is saved: it is a specimen.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `bottom-sheet--standard`.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake trail map with its standard bottom sheet and the key of states.
 *
 * @example
 * ```tsx
 * <Standard initialState="open" />
 * ```
 */
export default function Standard({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    bottomSheetReducer,
    initialState === 'open',
    (isOpen) => initialBottomSheetState('standard', isOpen),
  )
  const trail = trailById(state.trailId)
  const pinIdPrefix = useId()

  return (
    <Drawer.Root
      disablePointerDismissal
      modal={false}
      onOpenChange={(isOpen, details) => {
        // Only a close comes from the drawer: the pins raise the sheet themselves
        if (!isOpen) {
          dispatch({ type: 'close', via: closeWayOf(details.reason) })
          // The sheet no button opens gives the focus to the pin of the trail it showed, never to the page body. The
          // specimen makes the move, since Base UI's `finalFocus` says whose the focus is only for a keyboard's close, and
          // a press of Close drew the ring the keyboard had left on it (pr631-mi-102)
          handFocus(
            document.getElementById(`${pinIdPrefix}-${state.trailId}`),
            {
              preventScroll: true,
            },
          )
        }
      }}
      onSnapPointChange={(snapPoint) => {
        const detent = detentOfSnapPoint('standard', snapPoint)
        // A drag that settles at a height of the sheet moves the state there
        if (detent !== null) {
          dispatch({ type: 'snap', detent })
        }
      }}
      open={state.isOpen}
      snapPoint={SNAP_POINT_OF_DETENT[state.detent]}
      snapPoints={SNAP_POINTS}
    >
      <AppScreen>
        <PopupDemoPage
          lead="Press a pin to raise the sheet, then press another: the map stays usable. Drag the sheet by its handle between three heights, or use the Expand button, Close and Escape."
          states={STATES}
          statesIntro={statesIntroOf('standard')}
          title="Trail map"
        >
          <div
            aria-label="Map of three trails"
            className={MAP_CLASS}
            role="group"
          >
            {TRAILS.map((candidate, index) => (
              <button
                aria-pressed={state.isOpen && state.trailId === candidate.id}
                className={`${PIN_CLASS} ${PIN_PLACES[index] ?? ''}`}
                id={`${pinIdPrefix}-${candidate.id}`}
                key={candidate.id}
                onClick={() => {
                  // With the sheet open a pin chooses the trail; with it closed a pin raises the sheet
                  dispatch(
                    state.isOpen
                      ? { type: 'select', trailId: candidate.id }
                      : { type: 'open', trailId: candidate.id },
                  )
                }}
                type="button"
                // The first pin is where the reader's work starts when the stage lets them in
                {...(index === 0 ? { 'data-specimen-start': '' } : {})}
              >
                {candidate.name}
              </button>
            ))}
          </div>
          <StatusLine label="Last event" message={state.message} />
        </PopupDemoPage>
        {/* The page keeps room for the sheet, so that its end can scroll up above it */}
        {state.isOpen ? (
          <div aria-hidden="true" className={SHEET_ROOM_CLASS} />
        ) : null}
      </AppScreen>
      <Drawer.Portal>
        <Drawer.Viewport className={STANDARD_VIEWPORT_CLASS}>
          <Drawer.Popup
            className={STANDARD_POPUP_CLASS}
            data-covers-by-design="the entry is the bottom sheet itself, and its open sheet lies over the page it rises from"
            data-specimen-overlay=""
            // The close above has given the focus to the pin already
            finalFocus={false}
            initialFocus={false}
          >
            <SheetBody
              detent={state.detent}
              kind="standard"
              onStep={(direction) => {
                dispatch({ type: 'step', direction })
              }}
              trail={trail}
            />
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
