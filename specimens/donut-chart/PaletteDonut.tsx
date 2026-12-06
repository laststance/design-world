import { useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import { DonutArt } from './DonutArt.tsx'
import {
  CARD_CLASS,
  CARD_HEAD_CLASS,
  CENTRE_CLASS,
  CHART_GRID_CLASS,
  DONUT_BOX_CLASS,
  DONUT_CLASS,
  LEGEND_CLASS,
  LEGEND_DOT_CLASS,
  LEGEND_NUMBER_CLASS,
  LEGEND_ROW_CLASS,
  LEGEND_SHARE_CLASS,
  NOTE_CLASS,
  PAGE_CLASS,
  TITLE_CLASS,
  TOTAL_CLASS,
  TOTAL_WORD_CLASS,
} from './palette-class-names.ts'
import {
  SEGMENTS,
  TOTAL,
  coloursFor,
  paletteSentence,
  shareOf,
} from './palette-model.ts'
import type { PaletteId } from './palette-model.ts'
import { PaletteMenu } from './PaletteMenu.tsx'
import { PaletteStateKey } from './PaletteStateKey.tsx'

/**
 * Donut chart, Palette menu with swatch ramps: a donut of tickets by team with the total in its middle and a legend that
 * carries every number, so that colour is never the only carrier of the data. A menu recolours the chart, and every row
 * of it previews the ramp of colours the segments will take: Auto, which chooses by the number of segments, the colourful
 * palette with a hue for each team, and eight ramps of one hue that run from strong to pale as the teams get smaller. The
 * choice is a radio row of a Base UI menu drawn inside the page; the arrow keys move through it, and a line under the
 * chart says in words which palette is in force.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `donut-chart--palette-menu-with-ramps`. It starts with the menu shut over the colourful palette, so that the chart and its
 * legend are the first thing a reader sees (the visual scan of production, finding `v1-scan-P01-2`: the open menu lay over
 * the whole ring on a phone); the address `?state=open` starts it with the menu open.
 *
 * @param props - The state the specimen starts in.
 * @returns The page with the chart, the menu and the key of states.
 *
 * @example
 * ```tsx
 * <PaletteDonut initialState="open" />
 * ```
 */
export default function PaletteDonut({
  initialState,
}: SpecimenProps): ReactElement {
  const [palette, setPalette] = useState<PaletteId>('colourful')
  const [isOpen, setIsOpen] = useState(initialState === 'open')
  // The element inside the page that the menu is drawn into
  const [host, setHost] = useState<HTMLElement | null>(null)
  const colours = coloursFor(palette, SEGMENTS.length)
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <section
          aria-labelledby="chart-title"
          className={`${CARD_CLASS} relative`}
          ref={setHost}
        >
          <div className={CARD_HEAD_CLASS}>
            <h1 className={TITLE_CLASS} id="chart-title">
              Tickets by team
            </h1>
            <PaletteMenu
              host={host}
              isOpen={isOpen}
              onChange={(next) => {
                setPalette(next)
              }}
              onOpenChange={setIsOpen}
              value={palette}
            />
          </div>
          <div className={CHART_GRID_CLASS}>
            <div className={DONUT_BOX_CLASS}>
              <DonutArt className={DONUT_CLASS} colours={colours} />
              <div className={CENTRE_CLASS}>
                <span className={TOTAL_CLASS}>{TOTAL}</span>
                <span className={TOTAL_WORD_CLASS}>Total</span>
              </div>
            </div>
            <ul aria-label="Tickets by team" className={LEGEND_CLASS}>
              {SEGMENTS.map((segment, index) => (
                <li className={LEGEND_ROW_CLASS} key={segment.id}>
                  <span
                    aria-hidden="true"
                    className={LEGEND_DOT_CLASS}
                    style={{ backgroundColor: colours[index] }}
                  />
                  {segment.label}
                  <span className={LEGEND_NUMBER_CLASS}>{segment.value}</span>
                  <span className={LEGEND_SHARE_CLASS}>
                    {shareOf(segment.value)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <p className={NOTE_CLASS} role="status">
          {paletteSentence(palette, SEGMENTS.length)}
        </p>
        <PaletteStateKey />
      </div>
    </AppScreen>
  )
}
