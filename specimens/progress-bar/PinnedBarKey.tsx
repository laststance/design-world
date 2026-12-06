import type { ReactElement } from 'react'

import { ControlStatesSample } from '../shared/ControlStatesSample.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { SUMMARY_LINES } from './pinned-bar-model.ts'
import { BarRow, PromptRow, TerminalScreen } from './TerminalScreen.tsx'

/**
 * Makes the rows of a pinned log from lines of text.
 *
 * @param lines - The lines, oldest first.
 * @returns The rows, each keyed by its place.
 */
function rowsOf(lines: readonly string[]): { key: number; text: string }[] {
  return lines.map((text, key) => ({ key, text }))
}

/** What the sample of a narrow terminal is as wide as: under the 496 px at which the bar takes its wide form. */
const NARROW_SAMPLE_CLASS = 'max-w-[300px]'

/** The states of the terminal and its controls, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'running',
    name: 'Running',
    description:
      'Lines scroll up the log while the bar row stays at the foot, redrawn in place with the share of finished steps.',
    sample: (
      <TerminalScreen
        isCompact
        footer={<BarRow percent={73} />}
        rows={rowsOf([
          'Unpacking fennel-ui (2.3.1) ...',
          'Setting up fennel-ui (2.3.1) ...',
        ])}
      />
    ),
  },
  {
    id: 'slow-step',
    name: 'Waiting on a slow step',
    description:
      'The bar counts finished steps, so it stands still at 90 percent while a slow step prints its own lines.',
    sample: (
      <TerminalScreen
        isCompact
        footer={<BarRow percent={90} />}
        rows={rowsOf([
          'update-index: pass 2 of 9',
          'update-index: pass 3 of 9',
        ])}
      />
    ),
  },
  {
    id: 'finished',
    name: 'Finished, bar erased',
    description:
      'The bar row is erased, so the saved log holds no bar. The summary prints and the prompt returns with a block cursor.',
    sample: (
      <TerminalScreen
        footer={<PromptRow />}
        isCompact
        rows={rowsOf(SUMMARY_LINES)}
      />
    ),
  },
  {
    id: 'narrow',
    name: 'A narrow terminal',
    description:
      'Under 496 px the bar has sixteen cells instead of forty, so the row never wraps or runs past the box.',
    sample: (
      <div className={NARROW_SAMPLE_CLASS}>
        <TerminalScreen
          isCompact
          footer={<BarRow percent={73} />}
          rows={rowsOf(['Setting up hazel-net (2.4.1) ...'])}
        />
      </div>
    ),
  },
  {
    id: 'paused',
    name: 'Paused',
    description:
      'The lines stop and the bar stands where it was. The control says Play, and it is where a reader who asked for less motion starts.',
    sample: (
      <TerminalScreen
        isCompact
        footer={<BarRow percent={73} />}
        rows={rowsOf(['Setting up fennel-ui (2.3.1) ...'])}
      />
    ),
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
 * The key of the pinned bar's states: each look held still on its own terminal, with its name and one sentence. The live
 * terminal above it is the real thing; this is the page naming what each look is.
 *
 * The pinned bar specimen draws it under the terminal. Every sample is hidden from assistive technology and holds no
 * control, so that Tab never lands on a picture.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <PinnedBarKey />
 * ```
 */
export function PinnedBarKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every look of the terminal above, held still and named."
      layout="stacked"
      states={NAMED_STATES}
    />
  )
}
