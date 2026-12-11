import { useState } from 'react'
import type { ReactElement } from 'react'

import type { SpecimenState } from '../../lib/specimen-states.ts'

import { DESTINATIONS, INTRO, PANEL_ID, PANEL_TITLE_ID } from './app-content.ts'
import type { DestinationId } from './app-content.ts'
import {
  APP_BODY_CLASS,
  APP_NAME_CLASS,
  APP_PAGE_CLASS,
  BUTTON_CLASS,
  CARD_CLASS,
  DESKTOP_FRAME_CLASS,
  PAGE_CLASS,
  PANEL_CLASS,
  PANEL_HEADER_CLASS,
  PANEL_TITLE_CLASS,
  PHONE_FRAME_CLASS,
  SCRIM_CLASS,
  SIDEBAR_CLASS,
  STATUS_CLASS,
  TOP_BAR_CLASS,
} from './class-names.ts'
import { MenuList } from './MenuList.tsx'
import {
  STATE_NAMES,
  STATE_SENTENCES,
  isPageBehindInert,
  isPanelHidden,
  sentencesOfLayout,
  stateKeyOf,
} from './off-canvas-model.ts'
import type { OffCanvasLayout } from './off-canvas-model.ts'
import { StateKey } from './StateKey.tsx'
import { useOffCanvas } from './use-off-canvas.ts'

/** What {@link OffCanvas} draws. */
interface OffCanvasProps {
  /** The layout to draw: the narrow window with its off canvas panel, or the wide one with its sidebar. */
  readonly layout: OffCanvasLayout
  /** The state the specimen starts in; the wide layout has only one, so it ignores it. */
  readonly initialState: SpecimenState
}

/**
 * Off canvas: a made-up app, Orchard Log, whose menu is a panel that sits off the canvas in a narrow window and a plain
 * sidebar in a wide one. In the narrow window the Menu button slides the panel in over the page with a scrim. Focus
 * moves into the panel, Tab stays inside it, the page behind is out of reach, and Escape, the scrim, Close and a
 * destination shut it, with focus going back to the Menu button. A closed panel is out of sight, out of the Tab order
 * and out of the accessibility tree. With less motion the panel moves at once. A status line and a key name every state.
 *
 * `Phone.tsx` and `Desktop.tsx` render it for the two variants of the entry.
 *
 * @param props - The layout and the state the specimen starts in.
 * @returns The page of the specimen: its intro, its window, its status line and its key.
 *
 * @example
 * ```tsx
 * <OffCanvas initialState="closed" layout="phone" />
 * ```
 */
export function OffCanvas({
  layout,
  initialState,
}: OffCanvasProps): ReactElement {
  const panel = useOffCanvas(initialState)
  const [current, setCurrent] = useState<DestinationId>('beds')
  const stateKey = stateKeyOf(panel.state, layout)
  const isPhone = layout === 'phone'
  const phase = panel.state.phase
  const destination =
    DESTINATIONS.find((candidate) => candidate.id === current) ??
    DESTINATIONS[0]

  const appBody = (
    <div className={APP_BODY_CLASS}>
      <h2 className="text-base font-semibold text-neutral-50">
        {destination?.label}
      </h2>
      {destination?.cards.map((card) => (
        <p className={CARD_CLASS} key={card}>
          {card}
        </p>
      ))}
    </div>
  )

  return (
    <div className={PAGE_CLASS}>
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-neutral-50">
          {INTRO[layout].title}
        </h1>
        <p data-specimen-intro className="text-sm text-neutral-300">
          {INTRO[layout].text}
        </p>
      </header>
      <div className={STATUS_CLASS}>
        <p className="text-xs text-neutral-300">State</p>
        <p
          className="text-base font-semibold text-neutral-50"
          data-off-canvas-state={stateKey}
        >
          {STATE_NAMES[stateKey]}
        </p>
        <div className="grid">
          {/* One unseen copy of each sentence the layout can say: the box is as tall as the longest, so a press moves nothing below it */}
          {sentencesOfLayout(layout).map((sentence) => (
            <span
              aria-hidden="true"
              className="invisible col-start-1 row-start-1 text-sm before:content-[attr(data-sentence)]"
              data-sentence={sentence}
              key={sentence}
            />
          ))}
          <p className="col-start-1 row-start-1 text-sm text-neutral-300">
            {STATE_SENTENCES[stateKey]}
          </p>
        </div>
      </div>

      {isPhone ? (
        <div className={PHONE_FRAME_CLASS}>
          <div
            className={APP_PAGE_CLASS}
            // The page behind a modal panel is out of reach of Tab and of the screen reader
            inert={isPageBehindInert(phase)}
          >
            <div className={TOP_BAR_CLASS}>
              <button
                aria-controls={PANEL_ID}
                aria-expanded={phase === 'open' || phase === 'opening'}
                aria-haspopup="dialog"
                className={BUTTON_CLASS}
                onClick={panel.open}
                ref={panel.triggerRef}
                type="button"
              >
                <span aria-hidden="true">☰</span>
                Menu
              </button>
              <span className={APP_NAME_CLASS}>Orchard Log</span>
            </div>
            {appBody}
          </div>
          <button
            aria-hidden="true"
            className={SCRIM_CLASS}
            data-phase={phase}
            onClick={panel.close}
            tabIndex={-1}
            type="button"
          />
          <div
            aria-labelledby={PANEL_TITLE_ID}
            aria-modal="true"
            className={PANEL_CLASS}
            // An open panel takes the reader's Escape, so that in the entry's stage it closes the panel and leaves the
            // specimen only when nothing is open (`specimens/frame-bridge.ts`)
            data-open={isPageBehindInert(phase) ? '' : undefined}
            data-phase={phase}
            data-specimen-overlay=""
            id={PANEL_ID}
            // A closed panel is out of the Tab order and the accessibility tree, not only out of sight
            inert={isPanelHidden(phase)}
            onKeyDown={panel.onPanelKeyDown}
            ref={panel.panelRef}
            role="dialog"
          >
            <div className={PANEL_HEADER_CLASS}>
              <h2 className={PANEL_TITLE_CLASS} id={PANEL_TITLE_ID}>
                Menu
              </h2>
              <button
                className={BUTTON_CLASS}
                onClick={panel.close}
                ref={panel.closeButtonRef}
                type="button"
              >
                Close
              </button>
            </div>
            <MenuList
              current={current}
              onSelect={(destinationId) => {
                setCurrent(destinationId)
                // Choosing a destination ends the menu's job, so the panel goes
                panel.close()
              }}
            />
          </div>
        </div>
      ) : (
        <div className={DESKTOP_FRAME_CLASS}>
          <div className={SIDEBAR_CLASS}>
            <div className={PANEL_HEADER_CLASS}>
              <h2 className={PANEL_TITLE_CLASS}>Menu</h2>
            </div>
            <MenuList current={current} onSelect={setCurrent} />
          </div>
          <div className={APP_PAGE_CLASS}>
            <div className={TOP_BAR_CLASS}>
              <span className={APP_NAME_CLASS}>Orchard Log</span>
            </div>
            {appBody}
          </div>
        </div>
      )}

      <StateKey />
    </div>
  )
}
