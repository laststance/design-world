import type { ReactElement } from 'react'

import {
  ERROR_ICON_CLASS,
  FIELD_ERROR_CLASS,
} from '../shared/form-class-names.ts'
import { ErrorIcon } from '../shared/form-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  MESSAGES_CLASS,
  PART_CAPTION_CLASS,
  PINNED_BOX_CLASS,
  SAMPLE_BOX_CLASS,
  SAMPLE_DISABLED_BUTTON_CLASS,
  SAMPLE_ENABLED_BUTTON_CLASS,
} from './table-form-class-names.ts'

/** One box of a pinned sample. */
interface SampleBox {
  /** The caption above the box. */
  readonly caption: string
  /** What the box holds; an empty string for an empty box. */
  readonly value: string
  /** The sentence under the box when its part is wrong; an empty string when it is fine. */
  readonly error: string
}

/** What {@link BoxesSample} draws. */
interface BoxesSampleProps {
  /** The boxes, in the order of the row. */
  readonly boxes: readonly SampleBox[]
  /** What stands beside the boxes, such as a pinned button; nothing by default. */
  readonly aside?: ReactElement
}

/**
 * A row of boxes pinned in a state, each with its caption and, where its part is wrong, a pink tint and the sentence under
 * the row. It holds no control, so it takes no focus; the page hides it from assistive technology.
 *
 * The state key below calls it once for each state.
 *
 * @param props - The boxes and what stands beside them.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <BoxesSample boxes={[{ caption: 'Given name', value: '', error: 'Enter the given name.' }]} />
 * ```
 */
function BoxesSample({ boxes, aside }: BoxesSampleProps): ReactElement {
  const wrong = boxes.filter((box) => box.error !== '')
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-end gap-2">
        {boxes.map((box) => (
          <div className="grid min-w-24 flex-1 gap-1" key={box.caption}>
            <span className={PART_CAPTION_CLASS}>{box.caption}</span>
            <div
              className={`${SAMPLE_BOX_CLASS} ${box.error === '' ? PINNED_BOX_CLASS.rest : PINNED_BOX_CLASS.wrong}`}
            >
              {box.value === '' ? (
                <span className="block min-h-5" />
              ) : (
                box.value
              )}
            </div>
          </div>
        ))}
        {aside}
      </div>
      {/* One sentence for each box that is wrong */}
      {wrong.length > 0 ? (
        <ul className={MESSAGES_CLASS}>
          {wrong.map((box) => (
            <li className={FIELD_ERROR_CLASS} key={box.caption}>
              <ErrorIcon className={ERROR_ICON_CLASS} />
              <span>Error: {box.error}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

/** The two boxes of the name row, empty. */
const EMPTY_NAME: readonly SampleBox[] = [
  { caption: 'Given name', value: '', error: '' },
  { caption: 'Family name', value: '', error: '' },
]

/**
 * The states of the table form, named. The form above shows each of them as it is used; the key under it holds each
 * pinned beside its name and a sentence.
 */
export const TABLE_STATES: readonly NamedState[] = [
  {
    id: 'default',
    name: 'Default',
    description:
      'Before any send nothing is wrong, whatever is empty: no tint and no sentence. A row that must be filled says so in its label cell.',
    sample: <BoxesSample boxes={EMPTY_NAME} />,
  },
  {
    id: 'empty-required',
    name: 'Empty required boxes',
    description:
      'After a refused send each empty box takes the tint, and a sentence with an icon names the part under the row: one for the given name, one for the family name.',
    sample: (
      <BoxesSample
        boxes={[
          { caption: 'Given name', value: '', error: 'Enter the given name.' },
          {
            caption: 'Family name',
            value: '',
            error: 'Enter the family name.',
          },
        ]}
      />
    ),
  },
  {
    id: 'one-part-missing',
    name: 'One part of a split value missing',
    description:
      'The postcode is two boxes. The first is right and stays plain; only the second is tinted, and its sentence says which part to fill.',
    sample: (
      <BoxesSample
        boxes={[
          { caption: 'Part 1, 2 digits', value: '12', error: '' },
          {
            caption: 'Part 2, 3 digits',
            value: '',
            error: 'Enter part 2 of the postcode.',
          },
        ]}
      />
    ),
  },
  {
    id: 'lookup-disabled',
    name: 'Lookup waiting',
    description:
      'The button that fills the address from the postcode is dim, with a dashed edge, and takes no press while the postcode is incomplete. It lights once both parts are filled.',
    sample: (
      <div className="flex flex-wrap items-center gap-3">
        <span className={SAMPLE_DISABLED_BUTTON_CLASS}>
          Look up the address
        </span>
        <span className={SAMPLE_ENABLED_BUTTON_CLASS}>Look up the address</span>
      </div>
    ),
  },
  {
    id: 'fixed',
    name: 'Fixed',
    description:
      'As each part is put right its tint and its sentence go, and the focus is not moved. The parts still wrong keep theirs.',
    sample: (
      <BoxesSample
        boxes={[
          { caption: 'Given name', value: 'Alder', error: '' },
          {
            caption: 'Family name',
            value: '',
            error: 'Enter the family name.',
          },
        ]}
      />
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const TABLE_STATES_INTRO =
  'Every state of the form, held still and named. Use the form above to see each one as it happens.'
