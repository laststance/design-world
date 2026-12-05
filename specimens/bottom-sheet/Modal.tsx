import { Drawer } from '@base-ui/react/drawer'
import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { StatusLine } from '../shared/OpenerList.tsx'
import { MENU_TRIGGER_CLASS } from '../shared/popup-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  TRAILS,
  SNAP_POINT_OF_DETENT,
  bottomSheetReducer,
  closeWayOf,
  detentOfSnapPoint,
  initialBottomSheetState,
  snapPointsOf,
  trailById,
  trailIdOfTrigger,
  trailTriggerIdOf,
} from './bottom-sheet-model.ts'
import {
  POPUP_CLASS,
  SCRIM_CLASS,
  TRAIL_ROW_CLASS,
  VIEWPORT_CLASS,
} from './class-names.ts'
import { namedStatesOf, statesIntroOf } from './named-states.tsx'
import { SheetBody } from './SheetBody.tsx'

/** The snap points of a modal sheet: half height and full height. */
const SNAP_POINTS = snapPointsOf('modal')

/** The key of states of a modal sheet, built once. */
const STATES = namedStatesOf('modal')

/**
 * Bottom sheet, Modal: a made-up trail finder whose Details buttons raise a modal bottom sheet. The sheet rests at
 * half height or full height, with the page behind dimmed and inert. A drag down with a mouse or a finger dismisses it
 * (a drag that stops high rests at the nearest height, and one that stops at the top goes to full height); the handle is a
 * 96 by 44 px bar for the pointer, the visible Expand button beside the title does the same for a reader with no pointer,
 * and a visible Close button and Escape close it.
 * Motion shows only for a reader who has not asked for less. Nothing real is saved: it is a specimen.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `bottom-sheet--modal`.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake trail finder with its modal bottom sheet and the key of states.
 *
 * @example
 * ```tsx
 * <Modal initialState="open" />
 * ```
 */
export default function Modal({ initialState }: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    bottomSheetReducer,
    initialState === 'open',
    (isOpen) => initialBottomSheetState('modal', isOpen),
  )
  const trail = trailById(state.trailId)

  return (
    <Drawer.Root
      onOpenChange={(isOpen, details) => {
        // A Details button was pressed: raise the sheet for the trail that it names
        if (isOpen) {
          dispatch({
            type: 'open',
            trailId: trailIdOfTrigger(details.trigger?.id) ?? state.trailId,
          })
          return
        }
        dispatch({ type: 'close', via: closeWayOf(details.reason) })
      }}
      onSnapPointChange={(snapPoint) => {
        const detent = detentOfSnapPoint('modal', snapPoint)
        // A drag that settles at a height of the sheet moves the state there
        if (detent !== null) {
          dispatch({ type: 'snap', detent })
        }
      }}
      open={state.isOpen}
      snapPoint={SNAP_POINT_OF_DETENT[state.detent]}
      snapPoints={SNAP_POINTS}
      triggerId={trailTriggerIdOf(state.trailId)}
    >
      <AppScreen inert={state.isOpen}>
        <PopupDemoPage
          lead="Press Details. Drag the sheet by its handle: up to expand it, down to dismiss it. The Expand button, Close and Escape do the same without a pointer."
          states={STATES}
          statesIntro={statesIntroOf('modal')}
          title="Trail finder"
        >
          <ul aria-label="Trails" className="flex flex-col gap-3">
            {TRAILS.map((candidate, index) => (
              <li className={TRAIL_ROW_CLASS} key={candidate.id}>
                <div className="min-w-0 flex-1 basis-48">
                  <p className="text-sm font-medium text-neutral-50">
                    {candidate.name}
                  </p>
                  <p className="mt-0.5 text-sm text-neutral-300">
                    {candidate.summary}
                  </p>
                </div>
                <Drawer.Trigger
                  aria-label={`Details of ${candidate.name}`}
                  className={MENU_TRIGGER_CLASS}
                  id={trailTriggerIdOf(candidate.id)}
                  // The first opener is where the reader's work starts when the stage lets them in
                  {...(index === 0 ? { 'data-specimen-start': '' } : {})}
                >
                  Details
                </Drawer.Trigger>
              </li>
            ))}
          </ul>
          <StatusLine label="Last event" message={state.message} />
        </PopupDemoPage>
      </AppScreen>
      <Drawer.Portal>
        <Drawer.Backdrop className={SCRIM_CLASS} />
        <Drawer.Viewport className={VIEWPORT_CLASS}>
          <Drawer.Popup className={POPUP_CLASS} data-specimen-overlay="">
            <SheetBody
              detent={state.detent}
              kind="modal"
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
