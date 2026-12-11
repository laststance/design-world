import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  CHEVRON_CLOSED_CLASS,
  ERROR_CLASS,
  FIELD_CLASS,
  FIELD_LABEL_CLASS,
  FILL_ROW_CLASS,
  SAMPLE_CHOSEN_ROW_CLASS,
  SAMPLE_CLASS,
  SAMPLE_FOCUSED_INPUT_CLASS,
  SWATCH_CLASS,
  TOKEN_NAME_CLASS,
} from './class-names.ts'
import { HEX_RULE } from './inspector-model.ts'

/** The states of the inspector that a reader reaches only by acting, each held still and named. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'nothing',
    name: 'Nothing selected',
    description:
      'The panel says so and says where to start, instead of showing fields that belong to no layer.',
    sample: (
      <div className={SAMPLE_CLASS}>
        Nothing is selected. Choose a layer in the list.
      </div>
    ),
  },
  {
    id: 'frame',
    name: 'Frame selected',
    description:
      'A frame has five sections: position, layout, size, appearance and fill. The row in the list is ringed.',
    sample: (
      <div className={SAMPLE_CHOSEN_ROW_CLASS}>
        Features<span className="ml-auto text-xs font-normal">frame</span>
      </div>
    ),
  },
  {
    id: 'shape',
    name: 'Shape selected',
    description:
      'A shape inside a frame has no layout section, and the panel is rebuilt for it at once.',
    sample: (
      <div className={`${SAMPLE_CHOSEN_ROW_CLASS} ml-4`}>
        Card A<span className="ml-auto text-xs font-normal">shape</span>
      </div>
    ),
  },
  {
    id: 'token',
    name: 'Fill bound to a token',
    description:
      'The fill shows the token name, the meaning, beside a swatch of the colour it gives now. Detach turns it into a plain colour.',
    sample: (
      <div className={`${SAMPLE_CLASS} ${FILL_ROW_CLASS}`}>
        <span className={SWATCH_CLASS} style={{ backgroundColor: '#2f6f5a' }} />
        <span className={TOKEN_NAME_CLASS}>accent</span>
      </div>
    ),
  },
  {
    id: 'folded',
    name: 'Section folded',
    description:
      'A folded section keeps only its header and an arrow that points right; it stays folded for the next layer.',
    sample: (
      <div className={`${SAMPLE_CLASS} flex justify-between font-semibold`}>
        Fill
        <span className={CHEVRON_CLOSED_CLASS} />
      </div>
    ),
  },
  {
    id: 'focus',
    name: 'Field with the keyboard',
    description:
      'A white ring round the field the keyboard is on. A colour that is not six digits also gets a red border and a sentence.',
    sample: (
      <div className="grid grid-cols-2 gap-2">
        <div className={`${FIELD_CLASS} col-span-2`}>
          <span className={FIELD_LABEL_CLASS}>Colour</span>
          <div aria-invalid="true" className={SAMPLE_FOCUSED_INPUT_CLASS}>
            #2f6f5
          </div>
        </div>
        <p className={ERROR_CLASS}>{HEX_RULE}</p>
      </div>
    ),
  },
]

/**
 * The key of the Token-aware property inspector specimen: each state a reader reaches only by choosing or folding, held
 * still and named. Each sample is a picture, with nothing in it that takes focus.
 *
 * Drawn under the workspace by {@link TokenInspector}.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Each look the inspector takes, held still. The live workspace above is the real thing."
      states={NAMED_STATES}
    />
  )
}
