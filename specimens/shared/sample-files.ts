/** One file of the sample list every specimen shows: neutral sample content, naming no person and no product. */
export interface SampleFile {
  /** The file's id, unique in the list. */
  readonly id: string
  /** The file's name, as its row shows it. */
  readonly name: string
  /** What kind of file it is. */
  readonly kind: string
  /** Where the file stands. */
  readonly status: 'Draft' | 'In review' | 'Published'
  /** When it was last edited, in words. */
  readonly edited: string
}

/** The file a specimen in its open state shows: the second row, so that rows stay in view above and below it. */
export const OPEN_FILE: SampleFile = {
  id: 'release-notes',
  name: 'Release notes',
  kind: 'Document',
  status: 'In review',
  edited: 'Edited Tuesday',
}

/** The list of files the fake application of every specimen shows. */
export const SAMPLE_FILES: readonly SampleFile[] = [
  {
    id: 'quarterly-plan',
    name: 'Quarterly plan',
    kind: 'Document',
    status: 'Draft',
    edited: 'Edited Monday',
  },
  OPEN_FILE,
  {
    id: 'team-handbook',
    name: 'Team handbook',
    kind: 'Document',
    status: 'Published',
    edited: 'Edited last week',
  },
  {
    id: 'budget-sheet',
    name: 'Budget sheet',
    kind: 'Spreadsheet',
    status: 'Draft',
    edited: 'Edited last week',
  },
  {
    id: 'design-review',
    name: 'Design review',
    kind: 'Slides',
    status: 'In review',
    edited: 'Edited in March',
  },
  {
    id: 'launch-checklist',
    name: 'Launch checklist',
    kind: 'Checklist',
    status: 'Published',
    edited: 'Edited in March',
  },
]

/** The start of the id of every row control, followed by the file's id. */
const ROW_ID_PREFIX = 'file-'

/**
 * Gives the id of the control in a file's row: the trigger that opens the file's details (or its confirmation), the
 * id Base UI's `triggerId` takes and focus goes back to.
 *
 * The specimens call it for every row and for the row their open state starts on.
 *
 * @param fileId - The file's id.
 * @returns The row control's id.
 *
 * @example
 * ```ts
 * rowIdOf('release-notes') // => 'file-release-notes'
 * ```
 */
export function rowIdOf(fileId: string): string {
  return `${ROW_ID_PREFIX}${fileId}`
}

/**
 * Marks the control of the list's first row as the place where the reader's work starts while nothing is open
 * (`data-specimen-start`): the specimen page puts focus there when the stage lets the reader into a specimen whose
 * drawer, panel or dialog is closed.
 *
 * The specimens spread it on every row control.
 *
 * @param fileId - The file's id.
 * @returns The mark for the first row's control, and nothing for the other rows.
 *
 * @example
 * ```ts
 * startMarkOf('quarterly-plan') // => { 'data-specimen-start': '' }
 * startMarkOf('release-notes') // => {}
 * ```
 */
export function startMarkOf(fileId: string): {
  readonly 'data-specimen-start'?: ''
} {
  return fileId === SAMPLE_FILES[0]?.id ? { 'data-specimen-start': '' } : {}
}

/**
 * Finds the file whose row control has an id, so that a specimen shows the file the reader opened.
 *
 * The specimens call it with the id of the trigger that opened their drawer, dialog or panel.
 *
 * @param rowId - A row control's id.
 * @returns The file, or the open state's file when the id is no row's.
 *
 * @example
 * ```ts
 * fileOfRow('file-budget-sheet').name // => 'Budget sheet'
 * fileOfRow('unknown').name // => 'Release notes'
 * ```
 */
export function fileOfRow(rowId: string): SampleFile {
  const fileId = rowId.slice(ROW_ID_PREFIX.length)
  // An id that is no row's falls back to the file the open state shows
  return SAMPLE_FILES.find((file) => file.id === fileId) ?? OPEN_FILE
}
