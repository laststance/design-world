import { Tooltip } from '@base-ui/react/tooltip'
import { useId, useReducer, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/popup-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'

import {
  EDGE_BOX_CLASS,
  EDGE_BUTTON_CLASS,
  ICON_BUTTON_CLASS,
  PLAIN_BUTTON_CLASS,
  TOOLTIP_POPUP_CLASS,
} from './class-names.ts'
import { Glyph } from './Glyph.tsx'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'
import {
  initialToolbarState,
  isActionReady,
  TOOLBAR_ACTIONS,
  toolbarReducer,
  tooltipTextOf,
} from './toolbar-model.ts'
import type { ToolbarActionId, ToolbarState } from './toolbar-model.ts'

/** How long the pointer rests on a button before its tooltip shows, in milliseconds. */
const SHOW_DELAY_MS = 300

/** The gap between a button and its tooltip, in pixels. */
const TOOLTIP_GAP_PX = 8

/** What {@link HintButton} needs. */
interface HintButtonProps {
  /** The button's id, which names its action in {@link TOOLBAR_ACTIONS}. */
  readonly id: ToolbarActionId
  /** What the toolbar remembers: which toggles are on, and whether the note is saved. */
  readonly state: ToolbarState
  /** Called with the button's id when it is pressed. */
  readonly onPress: (id: ToolbarActionId) => void
  /** The classes of the button: the icon button's, or the text button's. */
  readonly className: string
  /** The box whose edges the tooltip stays inside; the page's viewport when none. */
  readonly boundary?: HTMLElement | null
  /** Whether the button is where the stage puts the reader's focus when it lets them in. */
  readonly isStart?: boolean
}

/**
 * A button with a tooltip: it opens on hover after a short rest and at once on keyboard focus, hides on Escape and on
 * a press, and never takes focus itself. The tooltip has the `tooltip` role and the button names it with
 * `aria-describedby` while it is open, which Base UI leaves to the page. A button that is off keeps its focus and says why in the tooltip, because a
 * real `disabled` button gets neither the hover nor the focus a tooltip needs.
 *
 * The toolbar draws it once for each button.
 *
 * @param props - The button's id, the toolbar's state, the handler, the classes and the box to stay in.
 * @returns The trigger with its tooltip.
 *
 * @example
 * ```tsx
 * <HintButton className={ICON_BUTTON_CLASS} id="bold" onPress={press} state={state} />
 * ```
 */
function HintButton({
  id,
  state,
  onPress,
  className,
  boundary = null,
  isStart = false,
}: HintButtonProps): ReactElement {
  const action = TOOLBAR_ACTIONS.find((candidate) => candidate.id === id)
  // The ids are a closed list, so a miss is a bug that must not render a half button
  if (action === undefined) {
    throw new Error(`The toolbar has no button with the id ${id}.`)
  }
  const isReady = isActionReady(id, state.isSaved)
  // The tooltip's own id, which the button names while the tooltip is open, as the ARIA pattern asks
  const tooltipId = useId()
  const [isOpen, setIsOpen] = useState(false)
  let content: ReactNode = <Glyph id={id} />
  // A text button writes its own name, so its name is its content
  if (action.showsName) {
    content = action.name
  }
  return (
    <Tooltip.Root onOpenChange={setIsOpen}>
      <Tooltip.Trigger
        aria-describedby={isOpen ? tooltipId : undefined}
        aria-disabled={isReady ? undefined : true}
        aria-label={action.showsName ? undefined : action.name}
        aria-pressed={action.isToggle ? state.onIds.includes(id) : undefined}
        className={className}
        data-specimen-start={isStart ? '' : undefined}
        onClick={() => {
          onPress(id)
        }}
        type="button"
      >
        {content}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner
          collisionBoundary={boundary ?? 'clipping-ancestors'}
          sideOffset={TOOLTIP_GAP_PX}
        >
          <Tooltip.Popup
            className={TOOLTIP_POPUP_CLASS}
            data-specimen-overlay=""
            id={tooltipId}
            role="tooltip"
          >
            {tooltipTextOf(id, state.isSaved)}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

/**
 * Tooltip, Toolbar: icon buttons whose names show in a tooltip. Hover, keyboard focus and Escape work as in a desktop
 * application; Share is off until the note is saved and its tooltip says so; two buttons at the edges of a box show the
 * tooltip flipping to the side that has room. A touch screen shows no tooltip, so the status line says in words what
 * each press did. Nothing is saved anywhere: it is a specimen.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `tooltip--toolbar`. The state a
 * specimen starts in makes no difference to a toolbar, so it takes no props.
 *
 * @returns The page with the toolbar, the edge box, the status line and the key of states.
 *
 * @example
 * ```tsx
 * <Toolbar />
 * ```
 */
export default function Toolbar(): ReactElement {
  const [state, dispatch] = useReducer(
    toolbarReducer,
    undefined,
    initialToolbarState,
  )
  // The box is a state, not a ref, so that the tooltips take it as their boundary once it exists
  const [boundary, setBoundary] = useState<HTMLElement | null>(null)
  const press = (id: ToolbarActionId): void => {
    dispatch({ type: 'press', id })
  }
  return (
    <AppScreen>
      <PopupDemoPage
        lead="Hover a button, or Tab to it, to read its tooltip. Nothing is saved or sent."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Note toolbar"
      >
        <Tooltip.Provider closeDelay={0} delay={SHOW_DELAY_MS}>
          <div
            aria-label="Note formatting"
            className="flex flex-wrap items-center gap-2"
            role="group"
          >
            <HintButton
              className={ICON_BUTTON_CLASS}
              id="bold"
              isStart
              onPress={press}
              state={state}
            />
            <HintButton
              className={ICON_BUTTON_CLASS}
              id="italic"
              onPress={press}
              state={state}
            />
            <HintButton
              className={ICON_BUTTON_CLASS}
              id="link"
              onPress={press}
              state={state}
            />
            <HintButton
              className={ICON_BUTTON_CLASS}
              id="share"
              onPress={press}
              state={state}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              className={PLAIN_BUTTON_CLASS}
              onClick={() => {
                dispatch({ type: 'save' })
              }}
              type="button"
            >
              Save note
            </button>
            <button
              className={PLAIN_BUTTON_CLASS}
              onClick={() => {
                dispatch({ type: 'reset' })
              }}
              type="button"
            >
              Reset
            </button>
          </div>
          <div className={EDGE_BOX_CLASS} ref={setBoundary}>
            <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 px-4 text-center text-sm text-neutral-300">
              The dashed box is the edge. A tooltip that would cross it opens on
              the other side.
            </p>
            <div className="absolute top-2 left-2">
              <HintButton
                boundary={boundary}
                className={EDGE_BUTTON_CLASS}
                id="archive"
                onPress={press}
                state={state}
              />
            </div>
            <div className="absolute right-2 bottom-2">
              <HintButton
                boundary={boundary}
                className={EDGE_BUTTON_CLASS}
                id="trash"
                onPress={press}
                state={state}
              />
            </div>
          </div>
          <p className={STATUS_LINE_CLASS} role="status">
            <span className={STATUS_LABEL_CLASS}>Last press: </span>
            {state.message}
          </p>
        </Tooltip.Provider>
      </PopupDemoPage>
    </AppScreen>
  )
}
