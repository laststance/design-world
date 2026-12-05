import { SAMPLE_IMAGES } from './sample-images.ts'
import type { LibraryImage } from './sample-images.ts'

/** How the picture is laid behind the window: cropped to fill it, shown whole, or repeated. */
export type FitMode = 'fill' | 'fit' | 'tile'

/** Where the picture sits in its box: the middle, or pushed to one side. */
export type PositionMode = 'left' | 'center' | 'right' | 'top' | 'bottom'

/** The window's colours: dark panes or light panes. */
type ThemeMode = 'dark' | 'light'

/** What the settings hold: the library, the picture in use, how it is laid and how much of it shows through the panes. */
export interface WellState {
  /** The pictures the library holds: the samples, then the ones the reader added. */
  readonly images: readonly LibraryImage[]
  /** The id of the picture in use, or `null` for no background picture. */
  readonly imageId: string | null
  /** How the picture is laid. */
  readonly fit: FitMode
  /** Where the picture sits. */
  readonly position: PositionMode
  /** How opaque the panes are, from 30 to 100: a lower number shows more of the picture. */
  readonly opacity: number
  /** The window's colours. */
  readonly theme: ThemeMode
  /** The sentence the live region says: what the last move did. */
  readonly message: string
  /** Why the last file was refused, or `null`. */
  readonly error: string | null
}

/** A look that sets the picture, the colours and the opacity together. */
interface Preset {
  /** The preset's id. */
  readonly id: string
  /** The preset's name. */
  readonly name: string
  /** The picture it uses. */
  readonly imageId: string
  /** The colours it uses. */
  readonly theme: ThemeMode
  /** The opacity it uses. */
  readonly opacity: number
}

/** What a reader does to the settings. */
export type WellAction =
  | { readonly type: 'choose'; readonly id: string | null }
  | { readonly type: 'remove' }
  | { readonly type: 'fit'; readonly fit: FitMode }
  | { readonly type: 'position'; readonly position: PositionMode }
  | { readonly type: 'opacity'; readonly opacity: number }
  | { readonly type: 'resetOpacity' }
  | { readonly type: 'preset'; readonly id: string }
  | { readonly type: 'add'; readonly image: LibraryImage }
  | { readonly type: 'reject'; readonly reason: string }

/** The lowest opacity the panes take: below it the words in them could no longer be read. */
export const MIN_OPACITY = 30

/** The opacity the panes start at and Reset returns to. */
const DEFAULT_OPACITY = 60

/** The largest image the well takes, in bytes: 2 MB. */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024

/** The kinds of file the well takes. */
const IMAGE_TYPES: readonly string[] = ['image/png', 'image/jpeg', 'image/webp']

/** The three looks of the presets variant. */
export const PRESETS: readonly Preset[] = [
  { id: 'dusk', name: 'Dusk', imageId: 'harbour', theme: 'dark', opacity: 60 },
  { id: 'sunny', name: 'Sunny', imageId: 'dunes', theme: 'light', opacity: 75 },
  { id: 'quiet', name: 'Quiet', imageId: 'meadow', theme: 'dark', opacity: 80 },
]

/**
 * The state the settings start in: the Dunes picture laid to fill, centred, with the panes at 60 per cent and dark.
 *
 * @returns The state.
 *
 * @example
 * ```ts
 * initialWellState().imageId // => 'dunes'
 * ```
 */
export function initialWellState(): WellState {
  return {
    images: SAMPLE_IMAGES,
    imageId: 'dunes',
    fit: 'fill',
    position: 'center',
    opacity: DEFAULT_OPACITY,
    theme: 'dark',
    message: '',
    error: null,
  }
}

/**
 * Finds the picture in use.
 *
 * @param state - The state.
 * @returns The picture, or `undefined` when none is in use.
 *
 * @example
 * ```ts
 * currentImageOf(initialWellState())?.name // => 'Dunes'
 * ```
 */
export function currentImageOf(state: WellState): LibraryImage | undefined {
  return state.images.find((image) => image.id === state.imageId)
}

/**
 * Names a file's image by its file name without the extension.
 *
 * @param fileName - The file's name.
 * @returns The name the library shows.
 *
 * @example
 * ```ts
 * imageNameOf('harbour-at-dawn.png') // => 'harbour-at-dawn'
 * ```
 */
export function imageNameOf(fileName: string): string {
  const dot = fileName.lastIndexOf('.')
  return dot > 0 ? fileName.slice(0, dot) : fileName
}

/**
 * Judges a file before it goes into the library: only a PNG, a JPEG or a WebP picture, and none over 2 MB.
 *
 * @param file - The file's type and size.
 * @param file.type - The file's media type.
 * @param file.size - The file's size in bytes.
 * @returns The reason the file is refused, in words, or `null` when it is taken.
 *
 * @example
 * ```ts
 * validateImageFile({ type: 'text/plain', size: 10 }) // => 'That file is not a PNG, JPEG or WebP image.'
 * ```
 */
export function validateImageFile(file: {
  readonly type: string
  readonly size: number
}): string | null {
  // Anything but the three kinds of picture is refused
  if (!IMAGE_TYPES.includes(file.type)) {
    return 'That file is not a PNG, JPEG or WebP image.'
  }
  return file.size > MAX_IMAGE_BYTES ? 'That image is over 2 MB.' : null
}

/**
 * Writes the colour of a pane: dark or light, at the opacity the slider gives.
 *
 * @param theme - The window's colours.
 * @param opacity - The opacity, from 30 to 100.
 * @returns A CSS colour.
 *
 * @example
 * ```ts
 * paneColorOf('dark', 60) // => 'rgb(10 10 10 / 60%)'
 * ```
 */
export function paneColorOf(theme: ThemeMode, opacity: number): string {
  const channels = theme === 'dark' ? '10 10 10' : '250 250 250'
  return `rgb(${channels} / ${String(opacity)}%)`
}

/** The CSS keywords of each position. */
const POSITIONS: Readonly<Record<PositionMode, string>> = {
  left: 'left center',
  center: 'center',
  right: 'right center',
  top: 'center top',
  bottom: 'center bottom',
}

/**
 * Writes the CSS that lays the picture behind the window: Fill crops it to cover the box, Fit shows it whole with the
 * rest of the box plain, and Tile repeats it small. A state with no picture gives a plain box.
 *
 * @param state - The state.
 * @returns The CSS properties for the layer behind the panes.
 *
 * @example
 * ```ts
 * backdropStyleOf({ ...initialWellState(), fit: 'tile' }).backgroundRepeat // => 'repeat'
 * ```
 */
export function backdropStyleOf(state: WellState): Record<string, string> {
  const image = currentImageOf(state)
  // No picture in use: the layer is plain
  if (image === undefined) {
    return { backgroundColor: '#171717' }
  }
  return {
    backgroundColor: '#171717',
    backgroundImage: image.css,
    backgroundPosition: POSITIONS[state.position],
    backgroundRepeat: state.fit === 'tile' ? 'repeat' : 'no-repeat',
    backgroundSize:
      state.fit === 'tile'
        ? '120px'
        : state.fit === 'fit'
          ? 'contain'
          : 'cover',
  }
}

/**
 * Says what the settings now show, for the line under the preview.
 *
 * @param state - The state.
 * @returns A phrase such as `Dunes · Fill`, or `No background picture`.
 *
 * @example
 * ```ts
 * summaryOf(initialWellState()) // => 'Dunes · Fill'
 * ```
 */
export function summaryOf(state: WellState): string {
  const image = currentImageOf(state)
  const fit = { fill: 'Fill', fit: 'Fit', tile: 'Tile' }[state.fit]
  return image === undefined
    ? 'No background picture'
    : `${image.name} · ${fit}`
}

/**
 * Finds the preset that the settings match: the one whose picture, colours and opacity are all the settings'.
 *
 * @param state - The state.
 * @returns The preset's id, or `null` when the look is custom.
 *
 * @example
 * ```ts
 * activePresetIdOf(wellReducer(initialWellState(), { type: 'preset', id: 'sunny' })) // => 'sunny'
 * ```
 */
export function activePresetIdOf(state: WellState): string | null {
  const match = PRESETS.find(
    (preset) =>
      preset.imageId === state.imageId &&
      preset.theme === state.theme &&
      preset.opacity === state.opacity,
  )
  return match?.id ?? null
}

/**
 * Moves the settings on one step.
 *
 * The specimens' components run it for every choice, slider move, drop and paste.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * wellReducer(initialWellState(), { type: 'fit', fit: 'tile' }).fit // => 'tile'
 * ```
 */
export function wellReducer(state: WellState, action: WellAction): WellState {
  // One case for each thing a reader can do
  switch (action.type) {
    case 'choose':
      return {
        ...state,
        imageId: action.id,
        error: null,
        message:
          action.id === null
            ? 'No background picture.'
            : `Background picture: ${state.images.find((image) => image.id === action.id)?.name ?? 'unknown'}.`,
      }
    case 'remove':
      return {
        ...state,
        imageId: null,
        error: null,
        message: 'Background picture removed.',
      }
    case 'fit':
      return { ...state, fit: action.fit, message: `Layout: ${action.fit}.` }
    case 'position':
      return {
        ...state,
        position: action.position,
        message: `Position: ${action.position}.`,
      }
    case 'opacity':
      return {
        ...state,
        opacity: Math.min(100, Math.max(MIN_OPACITY, action.opacity)),
        message: '',
      }
    case 'resetOpacity':
      return {
        ...state,
        opacity: DEFAULT_OPACITY,
        message: `Panel opacity reset to ${String(DEFAULT_OPACITY)}%.`,
      }
    case 'preset': {
      const preset = PRESETS.find((candidate) => candidate.id === action.id)
      return preset === undefined
        ? state
        : {
            ...state,
            imageId: preset.imageId,
            theme: preset.theme,
            opacity: preset.opacity,
            error: null,
            message: `Look: ${preset.name}.`,
          }
    }
    case 'add':
      return {
        ...state,
        images: [...state.images, action.image],
        imageId: action.image.id,
        error: null,
        message: `Added ${action.image.name}.`,
      }
    case 'reject':
      return { ...state, error: action.reason, message: action.reason }
  }
}
