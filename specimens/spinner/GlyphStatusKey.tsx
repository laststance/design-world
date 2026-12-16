import type { ReactElement } from 'react'

import { ControlStatesSample } from '../shared/ControlStatesSample.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { initialStatusState, toggleWordsOf } from './glyph-status-model.ts'
import type { StatusState } from './glyph-status-model.ts'
import { StatusBlock } from './StatusBlock.tsx'

/** The job at a second, running, for the sample that shows counters climbing. */
const WORKING: StatusState = { ...initialStatusState(false), seconds: 41 }

/** The job paused where it stood. */
const PAUSED: StatusState = { ...WORKING, isPlaying: false, isHeld: true }

/** The job ended with its final figures. */
const DONE: StatusState = { ...WORKING, phase: 'done', isPlaying: false }

/** The job as a reader who asked for less motion finds it: not started, so the control says Play. */
const REDUCED_AT_REST: StatusState = initialStatusState(true)

/** The six steps the glyph goes through while it breathes, as the share of its full size. */
const GLYPH_STEPS: readonly { readonly id: string; readonly scale: number }[] =
  [
    { id: 'speck', scale: 0.15 },
    { id: 'small-growing', scale: 0.4 },
    { id: 'medium-growing', scale: 0.7 },
    { id: 'full', scale: 1 },
    { id: 'medium-shrinking', scale: 0.7 },
    { id: 'small-shrinking', scale: 0.4 },
  ]

/**
 * The sample of the glyph's six steps: the same asterisk at six sizes in a row, which is the whole of its breathing.
 *
 * The state key draws it for the state "Reduced motion, glyph fixed" beside the one fixed size.
 *
 * @returns Six glyphs side by side, each in a cell of one character.
 *
 * @example
 * ```tsx
 * <GlyphSteps />
 * ```
 */
function GlyphSteps(): ReactElement {
  return (
    <div className="flex items-center gap-4 text-indigo-300">
      {GLYPH_STEPS.map((step) => (
        <svg
          aria-hidden="true"
          fill="none"
          height="14"
          key={step.id}
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.8"
          viewBox="0 0 12 14"
          width="12"
        >
          <g
            style={{
              transformBox: 'fill-box',
              transformOrigin: 'center',
              transform: `scale(${String(step.scale)})`,
            }}
          >
            <path d="M6 1.5v11M0.8 7h10.4M2.3 3.2l7.4 7.6M9.7 3.2l-7.4 7.6" />
          </g>
        </svg>
      ))}
    </div>
  )
}

/** The states of the status block, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'working',
    name: 'Working, counters climbing',
    description:
      'The glyph breathes in one cell, a band of light crosses the label, the seconds tick and the token count climbs. Nothing around them moves.',
    sample: <StatusBlock state={WORKING} />,
  },
  {
    id: 'steps',
    name: 'The six steps of the glyph',
    description:
      'From a speck to its full size and back, about eight steps a second. It stays in its one cell, so the label never shifts.',
    sample: <GlyphSteps />,
  },
  {
    id: 'paused',
    name: 'Paused',
    description: `The glyph and the light stop, the counters stand where they were and the label says it is paused. The control says ${toggleWordsOf(PAUSED)}.`,
    sample: <StatusBlock state={PAUSED} />,
  },
  {
    id: 'done',
    name: 'Done, with final figures',
    description:
      'The glyph becomes a check mark in the same cell, the label turns green and the counters keep the figures the job ended with.',
    sample: <StatusBlock state={DONE} />,
  },
  {
    id: 'reduced',
    name: 'Reduced motion, glyph fixed',
    description: `The glyph stands still at three quarters of its size and the label has no light over it. The seconds and the tokens still count, once a reader presses ${toggleWordsOf(REDUCED_AT_REST)}.`,
    sample: <StatusBlock state={{ ...WORKING, isPlaying: false }} />,
  },
  {
    id: 'controls',
    name: 'Hover, press and focus on a control',
    description:
      'A hovering pointer lightens the control, a press darkens it and its words give a little, and the keyboard draws a white ring.',
    sample: <ControlStatesSample />,
  },
]

/**
 * The key of the status line's states: each look held still, with its name and one sentence. The live block above it is
 * the real thing; this is the page naming what each look is.
 *
 * The glyph status specimen draws it under the block. Every sample is hidden from assistive technology and holds no
 * control, so that Tab never lands on a picture.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <GlyphStatusKey />
 * ```
 */
export function GlyphStatusKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every look of the status block above, held still and named."
      states={NAMED_STATES}
    />
  )
}
