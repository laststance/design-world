import { Popover } from '@base-ui/react/popover'
import { useReducer, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { UiIcon } from '../shared/ui-icons.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import { FlagsPanel } from './FlagsPanel.tsx'
import {
  EDGE_BUTTON_CLASS,
  EDGE_DOT_CLASS,
  EDGE_PILL_CLASS,
  PAGE_CLASS,
  PANEL_CLASS,
  STAGE_CLASS,
  STAGE_LINE_CLASS,
  STAGE_TITLE_CLASS,
} from './overrides-class-names.ts'
import {
  canShare,
  initialOverrides,
  overridesReducer,
} from './overrides-model.ts'
import { OverridesStateKey } from './OverridesStateKey.tsx'

/**
 * Popover, Overrides panel with Apply: a developer-toolbar panel for overriding values, opened from a vertical pill on the
 * stage's right edge. Search and a Filter menu stand on one row, a scope select below, then one row for each flag with its
 * status chip and a dashed button that means "nothing set yet" and turns solid once the override is chosen. Changes are
 * held until Apply; Share stays dim until there is something applied; the split chevron offers other ways to apply. The
 * popover is non-modal: it opens beside its pill, Escape and the Close button shut it and give the focus back to the pill,
 * and the page behind stays usable. Its menus are drawn inside the panel's own element.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `popover--overrides-panel-with-apply`. It starts with the panel open, or shut.
 *
 * @param props - The state the specimen starts in.
 * @returns The page with the stage, the pill, the panel and the key of states.
 *
 * @example
 * ```tsx
 * <OverridesPopover initialState="open" />
 * ```
 */
export default function OverridesPopover({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    overridesReducer,
    undefined,
    initialOverrides,
  )
  const [isOpen, setIsOpen] = useState(initialState === 'open')
  // The element inside the page that the panel and its menus are drawn into
  const [host, setHost] = useState<HTMLDivElement | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLDivElement>(null)
  const hasAppliedOverrides = canShare(state) && !state.isPaused
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <div className={STAGE_CLASS} ref={setHost}>
          <h1 className={STAGE_TITLE_CLASS}>Orchard dashboard</h1>
          <div aria-hidden="true">
            <div className={`${STAGE_LINE_CLASS} w-2/3`} />
            <div className={`${STAGE_LINE_CLASS} w-1/2`} />
            <div className={`${STAGE_LINE_CLASS} w-3/4`} />
          </div>
          <div className={EDGE_PILL_CLASS} ref={pillRef}>
            <button
              aria-label="Pause overrides"
              aria-pressed={state.isPaused}
              className={EDGE_BUTTON_CLASS}
              onClick={() => {
                dispatch({ type: 'pause' })
              }}
              type="button"
            >
              <UiIcon className="size-5" name="eye" />
            </button>
            <Popover.Root
              onOpenChange={(open, details) => {
                const target = details.event.target
                // A press on the eye is on the pill, not outside the panel: the panel stays open
                if (
                  details.reason === 'outside-press' &&
                  target instanceof Node &&
                  pillRef.current?.contains(target) === true
                ) {
                  details.cancel()
                  return
                }
                setIsOpen(open)
              }}
              open={isOpen}
            >
              <Popover.Trigger
                aria-label="Flag overrides"
                className={EDGE_BUTTON_CLASS}
                data-specimen-start=""
              >
                <UiIcon className="size-5" name="list" />
                {hasAppliedOverrides ? (
                  <span aria-hidden="true" className={EDGE_DOT_CLASS} />
                ) : null}
              </Popover.Trigger>
              <Popover.Portal container={host}>
                <Popover.Positioner
                  align="center"
                  collisionPadding={8}
                  side="left"
                  sideOffset={8}
                >
                  <Popover.Popup
                    className={PANEL_CLASS}
                    data-specimen-overlay=""
                    initialFocus={searchRef}
                    ref={panelRef}
                  >
                    <FlagsPanel
                      dispatch={dispatch}
                      host={host}
                      panelRef={panelRef}
                      searchRef={searchRef}
                      state={state}
                    />
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          </div>
        </div>
        <OverridesStateKey />
      </div>
    </AppScreen>
  )
}
