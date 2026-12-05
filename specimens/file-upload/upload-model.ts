/**
 * The file upload's data and its rules: which files the list holds, which of them the form refuses and why, how far
 * each fake upload has got, and what the list says out loud after each add, refusal, removal and finished upload.
 * Pure TypeScript with no DOM and no `File`, so that every rule is tested without a browser; the specimen's
 * components only draw what {@link uploadReducer} has decided. Nothing is sent anywhere: an upload is a number that
 * grows by one step on each tick.
 */

/** The three ways a file gets into the list. */
export type Source = 'choose' | 'drop' | 'paste'

/** What the list needs to know about a file: the three facts a `File` carries. */
export interface FileFacts {
  /** The file's name, with its extension. */
  readonly name: string
  /** The file's size in bytes. */
  readonly size: number
  /** The file's MIME type, or an empty string when the browser does not know it. */
  readonly type: string
}

/** Where a file stands: on its way, uploaded, or refused. */
type UploadStatus = 'uploading' | 'done' | 'error'

/** One row of the list. */
export interface UploadItem extends FileFacts {
  /** The row's id, unique in the list and never used again after the row is removed. */
  readonly id: string
  /** How the file got into the list. */
  readonly source: Source
  /** Where the file stands. */
  readonly status: UploadStatus
  /** How much of the fake upload is done, from 0 to 100; a refused file stays at 0. */
  readonly progress: number
  /** The sentence that says why the file was refused, or `null` for a file that was taken. */
  readonly error: string | null
  /** Whether the last add put the row there: it keeps the word New until the next add or removal. */
  readonly fresh: boolean
}

/** Everything the specimen's components draw from. */
export interface UploadState {
  /** The rows, in the order the files were added. */
  readonly items: readonly UploadItem[]
  /** The number the next row's id is made from. */
  readonly nextId: number
  /** Whether files are being dragged over the zone. */
  readonly dragOver: boolean
  /** The sentence the live region says: what the last add, refusal, removal or finished upload did. */
  readonly message: string
}

/** What the zone is doing, in the words the page names the state with. */
export type UploadPhase =
  'empty' | 'rest' | 'drag-over' | 'uploading' | 'disabled'

/** The name the page gives each {@link UploadPhase}. */
export const PHASE_NAMES: Readonly<Record<UploadPhase, string>> = {
  empty: 'Empty',
  rest: 'Rest',
  'drag-over': 'Drag over',
  uploading: 'Uploading',
  disabled: 'Disabled',
}

/** The biggest file the form takes, in bytes. */
export const MAX_FILE_BYTES = 2 * 1024 * 1024

/** How many files the list holds at most; a refused file takes no place. */
export const MAX_FILES = 5

/** How much of an upload each tick does, in percent. */
const PROGRESS_STEP = 20

/** How long a tick lasts, in milliseconds: five ticks make an upload of a second and three quarters. */
export const TICK_MS = 350

/** The word each way of adding a file has in the row and in the live region. */
export const SOURCE_LABELS: Readonly<Record<Source, string>> = {
  choose: 'Chosen',
  drop: 'Dropped',
  paste: 'Pasted',
}

/** The word of each status, as the row shows it. */
const STATUS_WORDS: Readonly<Record<UploadStatus, string>> = {
  uploading: 'Uploading',
  done: 'Done',
  error: 'Error',
}

/** The verb the live region opens an add with. */
const SOURCE_VERBS: Readonly<Record<Source, string>> = {
  choose: 'Chose',
  drop: 'Dropped',
  paste: 'Pasted',
}

/** What the live region says before anything has been added. */
const READY_MESSAGE =
  'Ready. Choose files, drop them on the zone, or paste them with Ctrl+V or Command+V.'

/** What the live region says when the list is full and something is added. */
const FULL_MESSAGE = `The list holds ${String(MAX_FILES)} files. Remove one before you add more.`

/** What the live region says when an add holds no file, by the way the add was made. */
const NOTHING_MESSAGES: Readonly<Record<Source, string>> = {
  choose: 'Nothing was added. No file was chosen.',
  drop: 'Nothing was added. The drop held no file.',
  paste: 'Nothing was added. The clipboard holds no file or image.',
}

/** The names the rows show for the types the form knows by name; any other type shows as it is written. */
const TYPE_LABELS: Readonly<Record<string, string>> = {
  'image/png': 'PNG image',
  'image/jpeg': 'JPEG image',
  'image/gif': 'GIF image',
  'image/webp': 'WebP image',
  'image/svg+xml': 'SVG image',
  'application/pdf': 'PDF document',
  'text/plain': 'Text file',
  'text/csv': 'CSV file',
}

/**
 * Writes a number with one decimal and no ".0" at the end, so that 3 MB reads as "3 MB" and 1.5 KB as "1.5 KB".
 *
 * {@link formatSize} calls it for the number of every size above a byte.
 *
 * @param value - The number.
 * @returns The number as text.
 */
function trimmed(value: number): string {
  return value.toFixed(1).replace(/\.0$/u, '')
}

/**
 * Writes a size in bytes the way a row shows it: bytes below a kilobyte, kilobytes below a megabyte, else megabytes.
 *
 * The rows, the refusal sentences and the state key call it.
 *
 * @param bytes - The size in bytes.
 * @returns The size with its unit.
 *
 * @example
 * ```ts
 * formatSize(1536) // => '1.5 KB'
 * formatSize(3 * 1024 * 1024) // => '3 MB'
 * ```
 */
export function formatSize(bytes: number): string {
  // Below a kilobyte the exact count is the size
  if (bytes < 1024) {
    return `${String(bytes)} B`
  }
  const kilobytes = bytes / 1024
  // 1023.95 KB and more rounds to 1024 KB, which is written as a megabyte
  if (kilobytes < 1023.95) {
    return `${trimmed(kilobytes)} KB`
  }
  return `${trimmed(kilobytes / 1024)} MB`
}

/**
 * Names a file's type the way a row shows it.
 *
 * @param type - The file's MIME type, or an empty string.
 * @returns The name of a type the form knows, else the type as it is written, else "Unknown type".
 *
 * @example
 * ```ts
 * typeLabelOf('image/png') // => 'PNG image'
 * typeLabelOf('') // => 'Unknown type'
 * ```
 */
export function typeLabelOf(type: string): string {
  // A browser that does not know a file's type gives an empty one
  if (type === '') {
    return 'Unknown type'
  }
  return TYPE_LABELS[type] ?? type
}

/**
 * Lists names in a sentence: "a", "a and b", "a, b and c", and "a, b, c and 2 more" past three.
 *
 * @param names - The names, at least one.
 * @returns The names as text.
 *
 * @example
 * ```ts
 * listOf(['a.txt', 'b.png']) // => 'a.txt and b.png'
 * ```
 */
function listOf(names: readonly string[]): string {
  // Up to three names are all said; past that the rest are counted
  if (names.length <= 3) {
    return names.length <= 1
      ? names.join('')
      : `${names.slice(0, -1).join(', ')} and ${names.slice(-1).join('')}`
  }
  return `${names.slice(0, 3).join(', ')} and ${String(names.length - 3)} more`
}

/**
 * Tells whether the form takes a type of file: images, PDF documents and text.
 *
 * @param type - The file's MIME type, or an empty string.
 * @returns Whether the type is one of those.
 */
function isAcceptedType(type: string): boolean {
  return (
    type.startsWith('image/') ||
    type.startsWith('text/') ||
    type === 'application/pdf'
  )
}

/**
 * Decides whether the form refuses a file, and says why in words.
 *
 * The three rules run in order: the type, the size, then the room left in the list.
 *
 * @param facts - The file.
 * @param taken - How many files the list holds already, those taken in this add included.
 * @returns The sentence that says why the file is refused, or `null` when the form takes it.
 *
 * @example
 * ```ts
 * refusalOf({ name: 'big.png', size: 3 * 1024 * 1024, type: 'image/png' }, 0) // => 'It is 3 MB, over the 2 MB limit.'
 * ```
 */
export function refusalOf(facts: FileFacts, taken: number): string | null {
  // A file of another type is refused first, whatever its size
  if (!isAcceptedType(facts.type)) {
    return 'It is not an image, a PDF or a text file.'
  }
  // A file over the limit is refused with its size and the limit said
  if (facts.size > MAX_FILE_BYTES) {
    return `It is ${formatSize(facts.size)}, over the ${formatSize(MAX_FILE_BYTES)} limit.`
  }
  // A file that finds the list full is refused with the number said
  if (taken >= MAX_FILES) {
    return `The list holds ${String(MAX_FILES)} files at most.`
  }
  return null
}

/**
 * Counts the files the form took: the rows that are on their way or done. A refused row takes no place.
 *
 * @param state - The state.
 * @returns The number of rows that are not refused.
 */
function takenCount(state: Pick<UploadState, 'items'>): number {
  return state.items.filter((item) => item.status !== 'error').length
}

/**
 * Tells whether the list is full: the zone is then disabled and takes no more files.
 *
 * @param state - The state.
 * @returns Whether the list holds as many files as it takes.
 *
 * @example
 * ```ts
 * isFull(initialUploadState()) // => false
 * ```
 */
export function isFull(state: Pick<UploadState, 'items'>): boolean {
  return takenCount(state) >= MAX_FILES
}

/**
 * Names what the zone is doing. A full list outranks a drag, which outranks an upload on its way.
 *
 * @param state - The state.
 * @returns The phase.
 *
 * @example
 * ```ts
 * phaseOf(initialUploadState()) // => 'empty'
 * ```
 */
export function phaseOf(state: UploadState): UploadPhase {
  // A full list takes nothing, whatever else is going on
  if (isFull(state)) {
    return 'disabled'
  }
  // A drag over the zone outranks an upload on its way
  if (state.dragOver) {
    return 'drag-over'
  }
  // An upload on its way outranks a list at rest
  if (state.items.some((item) => item.status === 'uploading')) {
    return 'uploading'
  }
  return state.items.length === 0 ? 'empty' : 'rest'
}

/**
 * Says what a row's status is in one line: the percent for a file on its way, "Done", or the refusal.
 *
 * @param item - The row.
 * @returns The line the row shows under the file's facts.
 *
 * @example
 * ```ts
 * statusLineOf({ ...item, status: 'uploading', progress: 40 }) // => 'Uploading 40%'
 * ```
 */
export function statusLineOf(
  item: Pick<UploadItem, 'status' | 'progress' | 'error'>,
): string {
  // A refused file says why, after the word that names its status
  if (item.status === 'error') {
    return `${STATUS_WORDS.error}: ${item.error ?? ''}`
  }
  // A file on its way says its percent
  if (item.status === 'uploading') {
    return `${STATUS_WORDS.uploading} ${String(item.progress)}%`
  }
  return STATUS_WORDS.done
}

/**
 * Finds the row that takes the place of one that is removed, so that focus has somewhere to go: the next row, else the
 * one before it.
 *
 * @param items - The rows before the removal.
 * @param id - The id of the row that is removed.
 * @returns The id of the row to focus, or `null` when no other row is left.
 *
 * @example
 * ```ts
 * neighbourOf(items, 'file-2') // => 'file-3'
 * ```
 */
export function neighbourOf(
  items: readonly Pick<UploadItem, 'id'>[],
  id: string,
): string | null {
  const index = items.findIndex((item) => item.id === id)
  // A row that is not in the list leaves focus where it is
  if (index === -1) {
    return null
  }
  return items[index + 1]?.id ?? items[index - 1]?.id ?? null
}

/**
 * The state the specimen starts in: an empty list, nothing dragged, the ready sentence.
 *
 * @returns The state.
 *
 * @example
 * ```ts
 * initialUploadState().items // => []
 * ```
 */
export function initialUploadState(): UploadState {
  return { items: [], nextId: 1, dragOver: false, message: READY_MESSAGE }
}

/** What happens to the list: one of the ways to add, a tick of the fake uploads, a removal, or a drag. */
export type UploadAction =
  | {
      readonly type: 'add'
      readonly source: Source
      readonly files: readonly FileFacts[]
    }
  | { readonly type: 'tick' }
  | { readonly type: 'remove'; readonly id: string }
  | { readonly type: 'drag-over' }
  | { readonly type: 'drag-leave' }

/** The rows made from an add, and how many files the list holds once they stand in it. */
interface Made {
  readonly items: readonly UploadItem[]
  readonly taken: number
}

/**
 * Makes the rows of an add: each file is taken or refused in the order it came, and a taken file begins to upload.
 *
 * @param state - The state before the add.
 * @param source - How the files were added.
 * @param files - The files.
 * @returns The new rows.
 */
function rowsOf(
  state: UploadState,
  source: Source,
  files: readonly FileFacts[],
): readonly UploadItem[] {
  const made = files.reduce<Made>(
    (rowsMadeSoFar, facts, index) => {
      const error = refusalOf(facts, rowsMadeSoFar.taken)
      const item: UploadItem = {
        ...facts,
        id: `file-${String(state.nextId + index)}`,
        source,
        status: error === null ? 'uploading' : 'error',
        progress: 0,
        error,
        fresh: true,
      }
      return {
        items: [...rowsMadeSoFar.items, item],
        taken: rowsMadeSoFar.taken + (error === null ? 1 : 0),
      }
    },
    { items: [], taken: takenCount(state) },
  )
  return made.items
}

/**
 * Writes the sentence for an add: the files that were taken, then each refusal with its reason.
 *
 * @param source - How the files were added.
 * @param rows - The rows the add made.
 * @returns The sentence the live region says.
 */
function addedMessage(source: Source, rows: readonly UploadItem[]): string {
  const taken = rows.filter((row) => row.status !== 'error')
  const refused = rows.filter((row) => row.status === 'error')
  const takenSentence =
    taken.length === 0
      ? []
      : [
          `${SOURCE_VERBS[source]} ${listOf(taken.map((row) => row.name))}. Uploading.`,
        ]
  const refusedSentences = refused.map(
    (row) => `Refused ${row.name}. ${row.error ?? ''}`,
  )
  return [...takenSentence, ...refusedSentences].join(' ')
}

/**
 * Applies an add: the files become rows, the previous rows lose their New mark, and the live region says what
 * happened. A list that is full takes nothing and says so; an add with no file says that nothing was added.
 *
 * @param state - The state before the add.
 * @param source - How the files were added.
 * @param files - The files.
 * @returns The state after the add.
 */
function addFiles(
  state: UploadState,
  source: Source,
  files: readonly FileFacts[],
): UploadState {
  // No file in the drop, the paste or the choice: nothing changes but what is said
  if (files.length === 0) {
    return { ...state, dragOver: false, message: NOTHING_MESSAGES[source] }
  }
  // A full list is disabled: it takes nothing and says why
  if (isFull(state)) {
    return { ...state, dragOver: false, message: FULL_MESSAGE }
  }
  const rows = rowsOf(state, source, files)
  return {
    items: [...state.items.map((item) => ({ ...item, fresh: false })), ...rows],
    nextId: state.nextId + files.length,
    dragOver: false,
    message: addedMessage(source, rows),
  }
}

/**
 * Moves every upload on its way one step on, and says which files finished.
 *
 * @param state - The state before the tick.
 * @returns The state after it: the same one when no upload is on its way.
 */
function tickUploads(state: UploadState): UploadState {
  // A list with nothing on its way has nothing to move
  if (!state.items.some((item) => item.status === 'uploading')) {
    return state
  }
  const items = state.items.map((item): UploadItem => {
    // A refused or finished row stays as it is
    if (item.status !== 'uploading') {
      return item
    }
    const progress = Math.min(100, item.progress + PROGRESS_STEP)
    return {
      ...item,
      progress,
      status: progress === 100 ? 'done' : 'uploading',
    }
  })
  const finished = items.filter(
    (item, index) =>
      item.status === 'done' && state.items[index]?.status === 'uploading',
  )
  return {
    ...state,
    items,
    message:
      finished.length === 0
        ? state.message
        : `${listOf(finished.map((item) => item.name))} uploaded.`,
  }
}

/**
 * Removes a row and says so: a file on its way is stopped, an empty list is named, and a full list that has room again
 * says that files can be added.
 *
 * @param state - The state before the removal.
 * @param id - The id of the row.
 * @returns The state after it: the same one when no row has that id.
 */
function removeRow(state: UploadState, id: string): UploadState {
  const removed = state.items.find((item) => item.id === id)
  // A row that is gone already has nothing to remove
  if (removed === undefined) {
    return state
  }
  const items = state.items
    .filter((item) => item.id !== id)
    .map((item) => ({ ...item, fresh: false }))
  const parts = [
    `Removed ${removed.name}.`,
    ...(removed.status === 'uploading' ? ['Its upload stopped.'] : []),
    ...(items.length === 0 ? ['The list is empty.'] : []),
    ...(isFull(state) && !isFull({ items })
      ? ['You can add files again.']
      : []),
  ]
  return { ...state, items, message: parts.join(' ') }
}

/**
 * Every change of the list goes through here: one pure function from the state and an action to the next state.
 *
 * The specimen's `useReducer` calls it for each choice, drop, paste, tick, removal and drag.
 *
 * @param state - The state before the action.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * uploadReducer(initialUploadState(), { type: 'drag-over' }).dragOver // => true
 * ```
 */
export function uploadReducer(
  state: UploadState,
  action: UploadAction,
): UploadState {
  // Each kind of action is one change of the list
  switch (action.type) {
    case 'add':
      return addFiles(state, action.source, action.files)
    case 'tick':
      return tickUploads(state)
    case 'remove':
      return removeRow(state, action.id)
    case 'drag-over':
      // A full list is disabled, so no drag lights it up
      return state.dragOver || isFull(state)
        ? state
        : { ...state, dragOver: true }
    case 'drag-leave':
      return state.dragOver ? { ...state, dragOver: false } : state
  }
}
