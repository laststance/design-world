import type { ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'
import { UiIcon } from '../shared/ui-icons.tsx'

import {
  NOTE_CLASS,
  SAMPLE_CHIP_CLASS,
  SAMPLE_CHIP_OFF_CLASS,
  SAMPLE_CHOSEN_ROW_CLASS,
  SAMPLE_EFFECT_CLASS,
  SAMPLE_FOCUSED_INPUT_CLASS,
  SAMPLE_INPUT_CLASS,
  SAMPLE_LIST_CLASS,
  SAMPLE_MARK_CLASS,
  SAMPLE_PLUS_CLASS,
  SAMPLE_ROW_CLASS,
} from './upward-class-names.ts'
import { matchTokens } from './upward-model.ts'

/** What {@link SampleRows} draws: which tokens, and which of them is highlighted. */
interface SampleRowsProps {
  /** What the input holds, so that the rows are the ones the panel would list. */
  readonly query: string
  /** The row highlighted, or none. */
  readonly chosen?: number
}

/**
 * Draws a few rows of the list held still, each with its name and the effect it previews, and an input under them. It is
 * a picture, so it holds nothing that takes focus.
 *
 * @param props - The query and the highlighted row.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <SampleRows chosen={0} query="fa" />
 * ```
 */
function SampleRows({ query, chosen }: SampleRowsProps): ReactElement {
  return (
    <div>
      <div className={SAMPLE_LIST_CLASS}>
        {matchTokens(query)
          .slice(0, 3)
          .map((token, place) => (
            <div
              className={
                place === chosen ? SAMPLE_CHOSEN_ROW_CLASS : SAMPLE_ROW_CLASS
              }
              key={token.name}
            >
              <UiIcon className="size-4 shrink-0" name="code" />
              <span className="flex flex-col">
                <span className="[font-family:Geist_Mono,monospace] leading-5">
                  {token.name}
                </span>
                <span className={SAMPLE_EFFECT_CLASS}>{token.effect}</span>
              </span>
            </div>
          ))}
      </div>
      <div className="flex items-center gap-2">
        <div className={`${SAMPLE_FOCUSED_INPUT_CLASS} min-w-0 flex-1`}>
          {query}
        </div>
        <span className={SAMPLE_PLUS_CLASS}>
          <UiIcon className="size-5" name="plus" />
        </span>
      </div>
    </div>
  )
}

/** The states of the panel that a reader reaches only by typing or pressing, each held still and named. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'empty',
    name: 'Empty input',
    description:
      'No list and no plus button: the slot of the button is kept, so the input never changes width.',
    sample: <div className={SAMPLE_INPUT_CLASS}>Add tokens</div>,
  },
  {
    id: 'many',
    name: 'List open, narrowed live',
    description:
      'Rows show a name and what it does. The list opens upward, is capped, and scrolls inside when it is longer.',
    sample: <SampleRows chosen={0} query="fa" />,
  },
  {
    id: 'highlight',
    name: 'Row highlighted',
    description:
      'Down and Up move a line round one row and the focus stays in the input. Enter adds that row.',
    sample: <SampleRows chosen={1} query="fa" />,
  },
  {
    id: 'none',
    name: 'No match, list closed',
    description:
      'A name no token holds closes the list. The plus button still adds the name as typed.',
    sample: (
      <div className="flex items-center gap-2">
        <div className={`${SAMPLE_FOCUSED_INPUT_CLASS} min-w-0 flex-1`}>
          tilt-2
        </div>
        <span className={SAMPLE_PLUS_CLASS}>
          <UiIcon className="size-5" name="plus" />
        </span>
      </div>
    ),
  },
  {
    id: 'chips',
    name: 'Chips on and off',
    description:
      'A chosen row becomes a chip with a check box. Unchecking turns the item off and keeps the chip, dimmed.',
    sample: (
      <div className="flex flex-wrap gap-2">
        <span className={SAMPLE_CHIP_CLASS}>
          <span className={SAMPLE_MARK_CLASS}>
            <CheckIcon className="size-3" />
          </span>
          gap-2
        </span>
        <span className={SAMPLE_CHIP_OFF_CLASS}>
          <span className={SAMPLE_MARK_CLASS} />
          fade-50
        </span>
      </div>
    ),
  },
  {
    id: 'added',
    name: 'Row chosen, chip added',
    description:
      'The input empties, the list shuts, and a line that a screen reader hears says what was added.',
    sample: <p className={NOTE_CLASS}>Added fade-50.</p>,
  },
]

/**
 * The key of the Combobox specimen whose list opens upward: each state a reader reaches only by typing or pressing,
 * held still and named. Each sample is a picture, with nothing in it that takes focus.
 *
 * Drawn under the panel by {@link UpwardPanel}.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <UpwardStateKey />
 * ```
 */
export function UpwardStateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Each look the panel takes, held still. The live panel above is the real thing."
      states={NAMED_STATES}
    />
  )
}
