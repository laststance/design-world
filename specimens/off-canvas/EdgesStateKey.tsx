import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_COLUMN_CLASS,
  SAMPLE_FRAME_CLASS,
  SAMPLE_PANEL_CLASS,
  SAMPLE_SCRIM_CLASS,
  SAMPLE_WORD_CLASS,
} from './edges-class-names.ts'
import type { PanelEdge } from './edges-class-names.ts'

/** The word each open picture sets in its panel, so that the three are told apart without their place or their colour. */
const EDGE_WORD: Readonly<Record<PanelEdge, string>> = {
  left: 'Left',
  right: 'Right',
  bottom: 'Bottom',
}

/**
 * A small window with the panel of one edge open over a scrim, for the state key. It is a picture, so it holds no
 * control. The panel is a light surface that says its side in a word.
 *
 * @param props - The edge the panel comes from.
 * @returns The sample.
 */
function OpenSample({ edge }: { readonly edge: PanelEdge }): ReactElement {
  return (
    <div className={SAMPLE_FRAME_CLASS} data-sample={`open-${edge}`}>
      <span className={SAMPLE_SCRIM_CLASS} />
      <span className={SAMPLE_PANEL_CLASS[edge]} data-sample-part="panel">
        {EDGE_WORD[edge]}
      </span>
    </div>
  )
}

/** The states of the specimen that a reader reaches only by acting, each held still. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: 'Closed',
    description:
      'The panel is off the canvas and out of the keyboard and the screen reader; only the button shows.',
    sample: (
      <div className={SAMPLE_FRAME_CLASS} data-sample="closed">
        <span className="absolute top-3 left-3 h-3 w-16 rounded bg-white/40" />
        <span className={SAMPLE_WORD_CLASS}>Closed</span>
      </div>
    ),
  },
  {
    id: 'open-left',
    name: 'Open from the left',
    description:
      'The panel slides over the page from the left edge, and the page behind it is dimmed.',
    sample: <OpenSample edge="left" />,
  },
  {
    id: 'open-right',
    name: 'Open from the right',
    description:
      'The same panel from the right edge; Escape, Close or a press on the scrim puts it away.',
    sample: <OpenSample edge="right" />,
  },
  {
    id: 'open-bottom',
    name: 'Open from the bottom',
    description:
      'A sheet rises from the bottom edge and covers about half of the window.',
    sample: <OpenSample edge="bottom" />,
  },
  {
    id: 'persistent',
    name: 'Persistent form',
    description:
      'The form stays open beside the page: no button, no scrim and nothing behind it to lock.',
    sample: (
      <div className={SAMPLE_FRAME_CLASS} data-sample="persistent">
        <span className="absolute top-3 left-3 h-3 w-12 rounded bg-white/40" />
        <span className={SAMPLE_COLUMN_CLASS} data-sample-part="panel">
          Form
        </span>
      </div>
    ),
  },
]

/**
 * The key under the edges specimen: every look of the panel, held still and named.
 *
 * Drawn by {@link Edges}.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <EdgesStateKey />
 * ```
 */
export function EdgesStateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every look of the panel, held still and named. Make each one happen with the switches above."
      states={NAMED_STATES}
    />
  )
}
