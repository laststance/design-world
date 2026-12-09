import type { ReactElement } from 'react'

import { CheckIcon, ChevronDownIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { DonutArt } from './DonutArt.tsx'
import {
  AUTO_NOTE_CLASS,
  NOTE_CLASS,
  SAMPLE_DONUT_CLASS,
  SAMPLE_MENU_CLASS,
  SAMPLE_ROW_CLASS,
  SAMPLE_ROW_ON_CLASS,
  SAMPLE_TRIGGER_CLASS,
} from './palette-class-names.ts'
import {
  SEGMENTS,
  autoNoteOf,
  coloursFor,
  paletteSentence,
  swatchesOf,
} from './palette-model.ts'
import { Swatches } from './Swatches.tsx'

/** The states of the chart that a reader reaches only by choosing, each held still and named. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'multi',
    name: 'Multi-hue palette current',
    description:
      'Each team has a hue of its own, all at one lightness. The legend still carries every number.',
    sample: (
      <DonutArt
        className={SAMPLE_DONUT_CLASS}
        colours={coloursFor('colourful', SEGMENTS.length)}
      />
    ),
  },
  {
    id: 'hover',
    name: 'Row under the pointer or the keyboard',
    description:
      'The row takes a lighter ground and a line inside it, and the arrow keys move this mark from row to row.',
    sample: (
      <div className={SAMPLE_MENU_CLASS}>
        <div className={SAMPLE_ROW_CLASS}>
          <span className="size-4" />
          Teal
          <Swatches colours={swatchesOf('teal', SEGMENTS.length)} />
        </div>
        <div className={SAMPLE_ROW_ON_CLASS}>
          <span className="size-4" />
          Green
          <Swatches colours={swatchesOf('green', SEGMENTS.length)} />
        </div>
      </div>
    ),
  },
  {
    id: 'single',
    name: 'Single hue chosen',
    description:
      'The segments take one hue from strong to pale, in order of size, and the check moves to that row.',
    sample: (
      <DonutArt
        className={SAMPLE_DONUT_CLASS}
        colours={coloursFor('green', SEGMENTS.length)}
      />
    ),
  },
  {
    id: 'closed',
    name: 'Menu closed',
    description:
      'The button names the palette in force and shows its ramp. A line under the chart says the same in words.',
    sample: (
      <div className="grid gap-2">
        <span className={SAMPLE_TRIGGER_CLASS}>
          <span className="flex items-center justify-between gap-2">
            Palette: Green
            <ChevronDownIcon />
          </span>
          <Swatches colours={swatchesOf('green', SEGMENTS.length)} />
        </span>
        <p className={NOTE_CLASS}>
          {paletteSentence('green', SEGMENTS.length)}
        </p>
      </div>
    ),
  },
  {
    id: 'auto',
    name: 'Automatic',
    description:
      'Auto picks for the data: one hue once there are six segments or more, several below that. Its row says what it drew.',
    sample: (
      <div className={SAMPLE_MENU_CLASS}>
        <div className={`${SAMPLE_ROW_CLASS} flex-wrap`}>
          <CheckIcon />
          <span>
            Auto
            <span className={`${AUTO_NOTE_CLASS} block`}>
              {autoNoteOf(SEGMENTS.length)}
            </span>
          </span>
          <Swatches colours={swatchesOf('auto', SEGMENTS.length)} />
        </div>
      </div>
    ),
  },
]

/**
 * The key of the Donut chart specimen with a palette menu: each state a reader reaches only by choosing a palette, held
 * still and named. Each sample is a picture, with nothing in it that takes focus.
 *
 * Drawn under the chart by {@link PaletteDonut}.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <PaletteStateKey />
 * ```
 */
export function PaletteStateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Each look the chart and its menu take, held still. The live chart above is the real thing."
      states={NAMED_STATES}
    />
  )
}
