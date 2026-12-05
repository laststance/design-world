import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  CHOOSE_BASE_CLASS,
  CHOOSE_CLASS,
  EMPTY_LIST_CLASS,
  PINNED_CHOOSE_CLASS,
  ROW_CLASS,
} from './class-names.ts'
import { SampleZone } from './DropZone.tsx'
import { RowFace } from './FileRow.tsx'
import { refusalOf } from './upload-model.ts'
import type { UploadItem } from './upload-model.ts'
import { EMPTY_LIST_TEXT } from './UploadList.tsx'

/** What {@link SampleControl} draws. */
interface SampleControlProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The state the control is pinned in: a key of {@link PINNED_CHOOSE_CLASS}. */
  readonly pinned: keyof typeof PINNED_CHOOSE_CLASS
}

/**
 * The Choose files control pinned in one state, for the state key: the control's shape with the state held on by plain
 * classes instead of by the pointer or the keyboard.
 *
 * @param props - The sample's id and its pinned state.
 * @returns The sample control.
 */
function SampleControl({ id, pinned }: SampleControlProps): ReactElement {
  return (
    <span
      className={`${CHOOSE_BASE_CLASS} ${PINNED_CHOOSE_CLASS[pinned]}`}
      data-sample={id}
    >
      Choose files
    </span>
  )
}

/** What {@link SampleRow} draws. */
interface SampleRowProps {
  /** The id the sample carries as `data-sample`. */
  readonly id: string
  /** The row the sample shows. */
  readonly item: UploadItem
}

/**
 * A row of the list held still, for the state key: the same face as a real row, with the status the row carries.
 *
 * @param props - The sample's id and its row.
 * @returns The sample row.
 */
function SampleRow({ id, item }: SampleRowProps): ReactElement {
  return (
    <div
      className={ROW_CLASS}
      data-fresh={item.fresh ? '' : undefined}
      data-sample={id}
      data-status={item.status}
    >
      <RowFace item={item} />
    </div>
  )
}

/** What the sample rows share: a finished upload by drop, of an invented file. */
const SAMPLE_ROW: Omit<UploadItem, 'name' | 'size' | 'type'> = {
  id: 'sample',
  source: 'drop',
  status: 'done',
  progress: 100,
  error: null,
  fresh: false,
}

/** A file that is too big, whose refusal sentence the sample says as the form would. */
const TOO_BIG_FILE = {
  name: 'floor-plan.png',
  size: 3.4 * 1024 * 1024,
  type: 'image/png',
}

/**
 * The states of the specimen, named. The zone and the list above show each of them as it is used; here each is held
 * still beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description: 'The Choose files button with nothing on it.',
    sample: <SampleControl id="rest" pinned="rest" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the button: its border and its surface get lighter. A touch screen has no hover.',
    sample: <SampleControl id="hover" pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on the file input: a white outline stands off the button. Space or Enter opens the file picker.',
    sample: <SampleControl id="focus" pinned="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on the button: its surface turns darker and its border brighter.',
    sample: <SampleControl id="press" pinned="press" />,
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'The list holds 5 files: the zone is dimmed, the input leaves the tab order and the zone says The list is full.',
    sample: (
      <SampleZone chooseClass={CHOOSE_CLASS} id="disabled" phase="disabled" />
    ),
  },
  {
    id: 'empty',
    name: 'Empty',
    description:
      'No file is in the list: a dashed box says how to add one in place of the list.',
    sample: (
      <p className={EMPTY_LIST_CLASS} data-sample="empty">
        {EMPTY_LIST_TEXT}
      </p>
    ),
  },
  {
    id: 'drag-over',
    name: 'Drag over',
    description:
      'Files are over the zone: its border turns solid white, its surface lighter, and it says Release to add the files.',
    sample: (
      <SampleZone
        chooseClass={PINNED_CHOOSE_CLASS.rest}
        id="drag-over"
        phase="drag-over"
      />
    ),
  },
  {
    id: 'uploading',
    name: 'Uploading',
    description:
      'A file that was taken says its percent in words and fills a bar. Remove stops it.',
    sample: (
      <SampleRow
        id="uploading"
        item={{
          ...SAMPLE_ROW,
          name: 'wireframe.png',
          size: 184320,
          type: 'image/png',
          status: 'uploading',
          progress: 60,
        }}
      />
    ),
  },
  {
    id: 'done',
    name: 'Done',
    description:
      'The upload finished: the row says Done, its border is green and the bar is full.',
    sample: (
      <SampleRow
        id="done"
        item={{
          ...SAMPLE_ROW,
          name: 'meeting-notes.txt',
          size: 4300,
          type: 'text/plain',
          source: 'choose',
        }}
      />
    ),
  },
  {
    id: 'error',
    name: 'Error',
    description:
      'A refused file stays in the list with a dashed red border, the word Error and the reason in words. It takes no place in the list.',
    sample: (
      <SampleRow
        id="error"
        item={{
          ...SAMPLE_ROW,
          ...TOO_BIG_FILE,
          status: 'error',
          progress: 0,
          error: refusalOf(TOO_BIG_FILE, 0),
        }}
      />
    ),
  },
  {
    id: 'just-added',
    name: 'Just added',
    description:
      'The rows the last choice, drop or paste added carry a white ring and the word New until the next add or removal.',
    sample: (
      <SampleRow
        id="just-added"
        item={{
          ...SAMPLE_ROW,
          name: 'budget.pdf',
          size: 52000,
          type: 'application/pdf',
          source: 'paste',
          fresh: true,
        }}
      />
    ),
  },
]

/**
 * The key of the specimen's states: a list with a pinned sample of each state beside its name and a sentence. The
 * zone and the list above it are the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: every tick of an upload re-renders the list and leaves
 * the key alone. The specimen draws it under the list.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export const StateKey = memo(function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the zone and of a file, held still and named. Use the zone above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
