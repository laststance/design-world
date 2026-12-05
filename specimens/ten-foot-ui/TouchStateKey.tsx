import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  POSTER_PINNED_CLASS,
  SAMPLE_POSTER_CLASS,
} from './touch-class-names.ts'
import { posterBackground, tileOf } from './tv-data.ts'

/** What {@link SamplePoster} draws. */
interface SamplePosterProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly sample: keyof typeof POSTER_PINNED_CLASS
  /** The tile the poster is of. */
  readonly tileId: string
}

/**
 * A poster pinned in one state, for the state key: the same size and paint as the live poster, with the state held on by
 * plain classes instead of by the pointer. It is a picture, so it is not a button.
 *
 * @param props - The sample's name and tile.
 * @returns The sample.
 */
function SamplePoster({ sample, tileId }: SamplePosterProps): ReactElement {
  const tile = tileOf(tileId)
  return (
    <div
      className={`${SAMPLE_POSTER_CLASS} ${POSTER_PINNED_CLASS[sample]}`}
      data-sample={sample}
      style={{ background: posterBackground(tile.hue) }}
    >
      <span className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
      <span className="relative">{tile.title}</span>
      {sample === 'selected' ? (
        <span className="absolute top-1 left-1 rounded-md bg-emerald-300 px-1.5 py-0.5 text-[10px] font-bold text-neutral-950">
          Selected
        </span>
      ) : null}
    </div>
  )
}

/** The five states of a poster on the touched screen, each with a sample and a sentence. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'A poster that nothing touches: flat, with no ring. No tile holds a standing focus on a touch screen.',
    sample: <SamplePoster sample="rest" tileId="continue-2" />,
  },
  {
    id: 'hover',
    name: 'Hover (mouse)',
    description:
      'A mouse resting on it lifts the poster and brightens its edge. A finger gives no hover, so nothing depends on it.',
    sample: <SamplePoster sample="hover" tileId="continue-2" />,
  },
  {
    id: 'pressed',
    name: 'Pressed',
    description:
      'A finger or a mouse button is down: the poster sinks and darkens until it is let go.',
    sample: <SamplePoster sample="pressed" tileId="continue-2" />,
  },
  {
    id: 'selected',
    name: 'Selected',
    description:
      'The tap was let go on the poster: it is tagged Selected, and the strip names it and offers Close.',
    sample: <SamplePoster sample="selected" tileId="continue-2" />,
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'A poster that is not out yet is dashed and dim. A tap says why nothing opens, in words.',
    sample: <SamplePoster sample="disabled" tileId="fresh-7" />,
  },
]

/**
 * The key of the touched screen's five states, each pinned and named under the live screen.
 *
 * The touch variant draws it once, at the bottom. It never changes, so it is memoised.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <TouchStateKey />
 * ```
 */
export const TouchStateKey = memo(function TouchStateKey(): ReactElement {
  return (
    <StateKeyList
      intro="The five states of a poster, held still and named. The screen above is the live one."
      states={NAMED_STATES}
    />
  )
})
