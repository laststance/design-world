import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  COLUMN_CLASS,
  DEEP_SAMPLE_CLASS,
  SAMPLE_STRIP_CLASS,
} from './class-names.ts'
import type { Column, TreeNode } from './column-model.ts'
import { ColumnBody, ColumnRow } from './ColumnStrip.tsx'

/** A folder of the samples, which only its name and its chevron show. */
function folder(id: string, name: string): TreeNode {
  return { kind: 'folder', id, name, children: [] }
}

/** The locked folder of the samples. */
const LOCKED: TreeNode = {
  kind: 'folder',
  id: 'payroll',
  name: 'Payroll',
  isLocked: true,
  children: [],
}

/** A column of rows of the samples. */
function rowsColumn(name: string, rows: readonly TreeNode[]): Column {
  return { kind: 'rows', name, rows }
}

/** What {@link SampleStrip} draws. */
interface SampleStripProps {
  /** The columns, left to right, each with its chosen row. */
  readonly columns: readonly {
    readonly column: Column
    readonly chosenId?: string
  }[]
  /** The column that holds the focus, which lights its chosen row; the last one by default. */
  readonly focusColumn?: number
  /** Whether the columns stand at the strip's end, as in a path longer than the strip. */
  readonly isDeep?: boolean
}

/**
 * A strip of columns held still for the key, drawn with the live view's own column body and classes.
 *
 * @param props - The columns, the focused one and whether the path is deep.
 * @returns The sample.
 */
function SampleStrip({
  columns,
  focusColumn = columns.length - 1,
  isDeep = false,
}: SampleStripProps): ReactElement {
  return (
    <div className={isDeep ? DEEP_SAMPLE_CLASS : SAMPLE_STRIP_CLASS}>
      {columns.map(({ column, chosenId }, index) => (
        <div className={COLUMN_CLASS} key={`${String(index)}-${column.name}`}>
          <ColumnBody
            chosenId={chosenId}
            column={column}
            isFocused={index === focusColumn}
          />
        </div>
      ))}
    </div>
  )
}

/** What {@link HeldRowSample} draws. */
interface HeldRowSampleProps {
  /** The look the first row is held in. */
  readonly held: 'hover' | 'focus' | 'press'
}

/**
 * A column of two rows whose first is held in the look the pointer or the keyboard gives it.
 *
 * @param props - The look.
 * @returns The sample.
 */
function HeldRowSample({ held }: HeldRowSampleProps): ReactElement {
  return (
    <div className={SAMPLE_STRIP_CLASS}>
      <div className={COLUMN_CLASS}>
        <ColumnRow
          held={held}
          isTabStop={false}
          look={undefined}
          node={folder('website', 'Website')}
        />
        <ColumnRow
          isTabStop={false}
          look={undefined}
          node={folder('hiring', 'Hiring')}
        />
      </div>
    </div>
  )
}

/** The states of the column view, each with a sample held still. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'A row lists a folder or a file of the column; a chevron marks a folder, which opens a column.',
    sample: (
      <SampleStrip
        columns={[
          {
            column: rowsColumn('Projects', [
              folder('website', 'Website'),
              folder('hiring', 'Hiring'),
            ]),
          },
        ]}
      />
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description: 'The row under the pointer takes a lighter fill.',
    sample: <HeldRowSample held="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The row that holds the focus takes a white ring; the arrow keys move it, and the view is one Tab stop.',
    sample: <HeldRowSample held="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description: 'A row darkens under a press, before it is chosen.',
    sample: <HeldRowSample held="press" />,
  },
  {
    id: 'chosen',
    name: 'Chosen',
    description:
      'The chosen row of the column that holds the focus takes a blue fill and a bar at its start.',
    sample: (
      <SampleStrip
        columns={[
          {
            column: rowsColumn('Projects', [
              folder('website', 'Website'),
              folder('hiring', 'Hiring'),
            ]),
            chosenId: 'website',
          },
        ]}
      />
    ),
  },
  {
    id: 'on-the-path',
    name: 'On the path',
    description:
      'The chosen row of each earlier column stays marked in grey, so that the whole path reads from left to right.',
    sample: (
      <SampleStrip
        columns={[
          {
            column: rowsColumn('Files', [
              folder('projects', 'Projects'),
              folder('invoices', 'Invoices'),
            ]),
            chosenId: 'projects',
          },
          {
            column: rowsColumn('Projects', [
              folder('website', 'Website'),
              folder('hiring', 'Hiring'),
            ]),
            chosenId: 'website',
          },
        ]}
      />
    ),
  },
  {
    id: 'locked',
    name: 'Locked',
    description:
      'A locked folder stays in its column, dimmed, with the word Locked; it takes neither the focus nor a press.',
    sample: (
      <SampleStrip
        columns={[
          {
            column: rowsColumn('Files', [
              folder('invoices', 'Invoices'),
              LOCKED,
            ]),
          },
        ]}
      />
    ),
  },
  {
    id: 'long-name',
    name: 'Long name',
    description:
      'A long name ends in an ellipsis, and the column keeps its width.',
    sample: (
      <SampleStrip
        columns={[
          {
            column: rowsColumn('Files', [
              {
                kind: 'file',
                id: 'workshop-notes',
                name: 'Quarterly planning workshop notes for the whole team',
                detail: '',
              },
              folder('projects', 'Projects'),
            ]),
          },
        ]}
      />
    ),
  },
  {
    id: 'empty-folder',
    name: 'Empty folder',
    description:
      'A folder with nothing in it opens a column that says so in words.',
    sample: (
      <SampleStrip
        columns={[
          {
            column: rowsColumn('Specs', [folder('drafts', 'Drafts')]),
            chosenId: 'drafts',
          },
          { column: { kind: 'empty', name: 'Drafts' } },
        ]}
        focusColumn={0}
      />
    ),
  },
  {
    id: 'loading',
    name: 'Loading',
    description:
      'A folder whose rows are on their way opens a column with a spinner and the word Loading.',
    sample: (
      <SampleStrip
        columns={[
          {
            column: rowsColumn('Invoices', [folder('year-2026', '2026')]),
            chosenId: 'year-2026',
          },
          { column: { kind: 'loading', name: '2026' } },
        ]}
        focusColumn={0}
      />
    ),
  },
  {
    id: 'deep-path',
    name: 'Deep path',
    description:
      'A path longer than the view pushes the earliest column out on the left, and the newest stays whole in sight.',
    sample: (
      <SampleStrip
        columns={[
          {
            column: rowsColumn('Files', [folder('projects', 'Projects')]),
            chosenId: 'projects',
          },
          {
            column: rowsColumn('Projects', [folder('website', 'Website')]),
            chosenId: 'website',
          },
          {
            column: rowsColumn('Website', [folder('specs', 'Specs')]),
            chosenId: 'specs',
          },
          {
            column: rowsColumn('Specs', [folder('drafts', 'Drafts')]),
            chosenId: 'drafts',
          },
          { column: { kind: 'empty', name: 'Drafts' } },
        ]}
        focusColumn={3}
        isDeep
      />
    ),
  },
]

/**
 * The key under the column view: each state of the thing, named and held still. Beside the live view, which shows each
 * state as the reader reaches it, the key names them all at once.
 *
 * `States.tsx` draws it under the live view.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Each state of the column view above, held still: choose rows, use the arrow keys or open the folders to see them live."
      states={NAMED_STATES}
    />
  )
}
