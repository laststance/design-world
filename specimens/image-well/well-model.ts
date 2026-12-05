/** Where a picture came from: the way it reached the well. */
export type PictureSource = 'drop' | 'paste' | 'choose' | 'sample'

/** The picture the well shows. */
export interface Picture {
  /** Where the browser reads the picture: a blob address of a file, or a data address of a drawn sample. */
  readonly url: string
  /** The file's name, or the name of the drawn sample. */
  readonly name: string
  /** How the picture reached the well. */
  readonly source: PictureSource
  /** The picture's width in pixels. */
  readonly width: number
  /** The picture's height in pixels. */
  readonly height: number
  /** The file's size in bytes, or `null` for a picture the page drew itself. */
  readonly bytes: number | null
}

/** What a file is, as far as the well asks: the three facts the browser gives before it reads a byte. */
interface FileFacts {
  readonly name: string
  readonly size: number
  readonly type: string
}

/**
 * What the well is doing with a file it was given. A file that is being read is the `loading` state; one that was
 * turned away is `refused`, with its reason in words, and the picture that was there stays.
 */
export type Intake =
  | { readonly kind: 'idle' }
  | {
      readonly kind: 'loading'
      readonly name: string
      readonly source: PictureSource
    }
  | { readonly kind: 'refused'; readonly message: string }

/** What the specimen remembers. */
export interface WellState {
  /** The picture the well shows, or `null` for an empty well. */
  readonly picture: Picture | null
  /** What the well is doing with a file it was given. */
  readonly intake: Intake
  /** Whether a drag that carries files is over the well: it is the drop target. */
  readonly isOver: boolean
  /** The sentence the live region says: what happened last. */
  readonly message: string
}

/** What the face of the well is showing: a base layer and, over it, nothing or a sheet. */
export type WellPhase = 'empty' | 'filled' | 'over' | 'loading'

/** What a reader or the page can do. */
export type WellAction =
  | { readonly type: 'drag-over' }
  | { readonly type: 'drag-leave' }
  | {
      readonly type: 'loading'
      readonly name: string
      readonly source: PictureSource
    }
  | { readonly type: 'loaded'; readonly picture: Picture }
  | { readonly type: 'refused'; readonly message: string }
  | { readonly type: 'failed'; readonly name: string }
  | { readonly type: 'remove' }

/** The kinds of file the well takes. */
export const ACCEPTED_TYPES: readonly string[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]

/** The most bytes a picture may have: two megabytes. */
const MAX_BYTES = 2_000_000

/** The name a pasted picture gets when the browser gives it none. */
export const PASTED_NAME = 'pasted-picture'

/** How many bytes make a kilobyte, as a file's size is written. */
const BYTES_PER_KILOBYTE = 1000

/** How many bytes make a megabyte. */
const BYTES_PER_MEGABYTE = 1_000_000

/** The sentence the live region starts with, before anything is done. */
const FIRST_MESSAGE = 'A sample picture is in the well.'

/** The words that go before a picture's name, by the way it arrived. */
const ARRIVAL_WORDS: Readonly<Record<PictureSource, string>> = {
  drop: 'Dropped',
  paste: 'Pasted',
  choose: 'Chosen',
  sample: 'Drew',
}

/**
 * Writes a size in bytes the way a person reads it: kilobytes below a megabyte, megabytes above, with one decimal for
 * megabytes.
 *
 * @param bytes - The size in bytes.
 * @returns The size in words, such as `38 KB` or `3.2 MB`.
 *
 * @example
 * ```ts
 * formatBytes(38_400) // => '38 KB'
 * formatBytes(3_200_000) // => '3.2 MB'
 * ```
 */
export function formatBytes(bytes: number): string {
  const kilobytes = Math.max(1, Math.round(bytes / BYTES_PER_KILOBYTE))
  // Below a thousand kilobytes the kilobyte is the unit a reader knows
  if (kilobytes < BYTES_PER_KILOBYTE) {
    return `${kilobytes} KB`
  }
  return `${(bytes / BYTES_PER_MEGABYTE).toFixed(1)} MB`
}

/**
 * Judges a file before it is read: only the kinds of picture the well takes, and none above the size limit.
 *
 * The page calls it for every file that is dropped, pasted or chosen, before it starts to read it.
 *
 * @param facts - The file's name, size and type.
 * @returns The reason in words when the file is turned away, or `null` when it is taken.
 *
 * @example
 * ```ts
 * checkFile({ name: 'notes.pdf', size: 1000, type: 'application/pdf' }) // => 'notes.pdf is not a PNG, JPEG, WebP or GIF picture.'
 * ```
 */
export function checkFile(facts: FileFacts): string | null {
  // A file that is no picture of a kind the well takes is turned away first
  if (!ACCEPTED_TYPES.includes(facts.type)) {
    return `${facts.name} is not a PNG, JPEG, WebP or GIF picture.`
  }
  // A picture over the limit is turned away with its size and the limit
  if (facts.size > MAX_BYTES) {
    return `${facts.name} is ${formatBytes(facts.size)}. The most is ${formatBytes(MAX_BYTES)}.`
  }
  return null
}

/**
 * Writes the line under the well that says what it holds: how the picture arrived, its name, its size in pixels and
 * its weight.
 *
 * @param picture - The picture.
 * @returns The caption, such as `Dropped: sunrise.png, 640 by 640 px, 38 KB`.
 *
 * @example
 * ```ts
 * captionOf({ url: 'blob:x', name: 'a.png', source: 'drop', width: 64, height: 32, bytes: 2048 }) // => 'Dropped: a.png, 64 by 32 px, 2 KB'
 * ```
 */
export function captionOf(picture: Picture): string {
  const size = picture.bytes === null ? '' : `, ${formatBytes(picture.bytes)}`
  return `${ARRIVAL_WORDS[picture.source]}: ${picture.name}, ${picture.width} by ${picture.height} px${size}`
}

/**
 * Tells what the face of the well shows: a drag over it comes first, then a file being read, then the picture, then the
 * empty well.
 *
 * The well asks it on every render, to choose the sheet over the picture and the look of its edge.
 *
 * @param state - The well's state.
 * @returns The phase.
 *
 * @example
 * ```ts
 * phaseOf(initialWellState(null)) // => 'empty'
 * ```
 */
export function phaseOf(state: WellState): WellPhase {
  // A drag of files over the well is what the reader is looking at
  if (state.isOver) {
    return 'over'
  }
  // A file that is being read comes before the picture it will replace
  if (state.intake.kind === 'loading') {
    return 'loading'
  }
  return state.picture === null ? 'empty' : 'filled'
}

/** The `data-` attributes the well carries: each is present, as an empty text, while its state is on. */
interface WellAttributes {
  /** Present while the well holds a picture: its edge turns solid. */
  readonly 'data-filled'?: ''
  /** Present while a file is being read. */
  readonly 'data-loading'?: ''
  /** Present while a drag of files is over the well. */
  readonly 'data-over'?: ''
  /** Present while the last file was turned away: its edge turns rose. */
  readonly 'data-refused'?: ''
}

/**
 * Works out the `data-` attributes that the well's looks read from its state.
 *
 * The well spreads them on its box, so that every look comes from one place.
 *
 * @param state - The well's state.
 * @returns The attributes of the well's box.
 *
 * @example
 * ```ts
 * wellAttributes(initialWellState(null)) // => { 'data-filled': undefined, 'data-loading': undefined, 'data-over': undefined, 'data-refused': undefined }
 * ```
 */
export function wellAttributes(state: WellState): WellAttributes {
  const phase = phaseOf(state)
  return {
    'data-filled': state.picture === null ? undefined : '',
    'data-loading': phase === 'loading' ? '' : undefined,
    'data-over': phase === 'over' ? '' : undefined,
    'data-refused': state.intake.kind === 'refused' ? '' : undefined,
  }
}

/**
 * Names the well for assistive technology: what it is and what it holds.
 *
 * @param picture - The picture the well shows, or `null`.
 * @returns The name of the well's file input.
 *
 * @example
 * ```ts
 * wellName(null) // => 'Profile picture, empty'
 * ```
 */
export function wellName(picture: Picture | null): string {
  return `Profile picture, ${picture === null ? 'empty' : picture.name}`
}

/**
 * Gives the state the specimen starts in.
 *
 * @param first - The sample picture the well starts with.
 * @returns A well that shows the picture, with nothing being read and no drag over it.
 *
 * @example
 * ```ts
 * initialWellState(null).picture // => null
 * ```
 */
export function initialWellState(first: Picture | null): WellState {
  return {
    picture: first,
    intake: { kind: 'idle' },
    isOver: false,
    message: FIRST_MESSAGE,
  }
}

/**
 * The well's reducer: every drag over it, every file it starts to read, every picture it shows and every removal goes
 * through it.
 *
 * A refused file leaves the picture that was there, and a picture that replaces another says so in its sentence.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * wellReducer(initialWellState(null), { type: 'drag-over' }).isOver // => true
 * ```
 */
export function wellReducer(state: WellState, action: WellAction): WellState {
  // One answer for each thing that can happen to the well
  switch (action.type) {
    case 'drag-over':
      return { ...state, isOver: true }
    case 'drag-leave':
      return { ...state, isOver: false }
    case 'loading':
      return {
        ...state,
        isOver: false,
        intake: {
          kind: 'loading',
          name: action.name,
          source: action.source,
        },
        message: `Reading ${action.name} on this device.`,
      }
    case 'loaded':
      return {
        picture: action.picture,
        intake: { kind: 'idle' },
        isOver: false,
        message: `${ARRIVAL_WORDS[action.picture.source]} ${action.picture.name}${state.picture === null ? '' : ', replacing the picture that was there'}.`,
      }
    case 'refused':
      return {
        ...state,
        intake: { kind: 'refused', message: action.message },
        isOver: false,
        message: action.message,
      }
    case 'failed':
      return {
        ...state,
        intake: {
          kind: 'refused',
          message: `${action.name} could not be read as a picture.`,
        },
        message: `${action.name} could not be read as a picture.`,
      }
    case 'remove':
      return {
        picture: null,
        intake: { kind: 'idle' },
        isOver: false,
        message: 'Picture removed. The well is empty.',
      }
  }
}
