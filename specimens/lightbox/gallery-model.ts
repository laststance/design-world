/** The look of a drawn picture: a name for its gradient. */
export type PictureTone =
  'ember' | 'tide' | 'moss' | 'dusk' | 'frost' | 'dune' | 'reed' | 'glow'

/** One picture of the gallery: drawn shapes with a title and a sentence, never a photograph. */
export interface Picture {
  /** The picture's place in the gallery, from 0. */
  readonly index: number
  /** The short title the tile's caption and the viewer show. */
  readonly title: string
  /** One sentence that says what the drawing shows, for the viewer. */
  readonly description: string
  /** The look of the drawing. */
  readonly tone: PictureTone
}

/** The pictures of the gallery, in the order the tiles stand. */
export const PICTURES: readonly Picture[] = [
  {
    index: 0,
    title: 'Ember',
    description: 'A fold of amber and brown cut by a diagonal.',
    tone: 'ember',
  },
  {
    index: 1,
    title: 'Tide',
    description: 'Wide rings of blue, spreading from a low corner.',
    tone: 'tide',
  },
  {
    index: 2,
    title: 'Moss',
    description: 'Three bands of green, one lighter than the last.',
    tone: 'moss',
  },
  {
    index: 3,
    title: 'Dusk',
    description: 'A purple sky with a pale sun near its middle.',
    tone: 'dusk',
  },
  {
    index: 4,
    title: 'Frost',
    description: 'Fine blue stripes laid at an angle.',
    tone: 'frost',
  },
  {
    index: 5,
    title: 'Dune',
    description: 'Amber and brown rings around a bright centre.',
    tone: 'dune',
  },
  {
    index: 6,
    title: 'Reed',
    description: 'Upright stripes of green on a dark ground.',
    tone: 'reed',
  },
  {
    index: 7,
    title: 'Glow',
    description: 'A soft orange light on a deep blue field.',
    tone: 'glow',
  },
]

/** How many times larger the picture is drawn at each zoom step: the first is its own size. */
const ZOOM_STEPS = [1, 1.5, 2, 3] as const

/** What the viewer remembers. */
export interface ViewerState {
  /** Whether the viewer is open above the page. */
  readonly isOpen: boolean
  /** The picture the viewer shows, or the last one it showed while closed (where focus returns to). */
  readonly index: number
  /** Which of {@link ZOOM_STEPS} the picture is at. */
  readonly zoomStep: number
  /** How many pictures the gallery holds: 1 in the single-image form. */
  readonly total: number
}

/** What can happen to the viewer. */
export type ViewerAction =
  | { readonly type: 'open'; readonly index: number }
  | { readonly type: 'close' }
  | { readonly type: 'previous' }
  | { readonly type: 'next' }
  | { readonly type: 'zoom-in' }
  | { readonly type: 'zoom-out' }
  | { readonly type: 'set-total'; readonly total: number }

/**
 * Makes the viewer's first state: closed, on the first picture, at its own size.
 *
 * @param total - How many pictures the gallery holds.
 * @returns The state.
 *
 * @example
 * ```ts
 * initialViewerState(8).isOpen // => false
 * ```
 */
export function initialViewerState(total: number): ViewerState {
  return { isOpen: false, index: 0, zoomStep: 0, total }
}

/**
 * Tells whether the viewer can go to an earlier picture. The first picture has none before it, and the control says so
 * instead of wrapping round.
 *
 * @param state - The viewer's state.
 * @returns Whether Previous works.
 *
 * @example
 * ```ts
 * canGoPrevious(initialViewerState(8)) // => false
 * ```
 */
export function canGoPrevious(state: ViewerState): boolean {
  return state.index > 0
}

/**
 * Tells whether the viewer can go to a later picture.
 *
 * @param state - The viewer's state.
 * @returns Whether Next works.
 *
 * @example
 * ```ts
 * canGoNext(initialViewerState(8)) // => true
 * ```
 */
export function canGoNext(state: ViewerState): boolean {
  return state.index < state.total - 1
}

/**
 * Tells whether the picture can be drawn larger.
 *
 * @param state - The viewer's state.
 * @returns Whether Zoom in works.
 *
 * @example
 * ```ts
 * canZoomIn(initialViewerState(8)) // => true
 * ```
 */
export function canZoomIn(state: ViewerState): boolean {
  return state.zoomStep < ZOOM_STEPS.length - 1
}

/**
 * Tells whether the picture can be drawn smaller.
 *
 * @param state - The viewer's state.
 * @returns Whether Zoom out works.
 *
 * @example
 * ```ts
 * canZoomOut(initialViewerState(8)) // => false
 * ```
 */
export function canZoomOut(state: ViewerState): boolean {
  return state.zoomStep > 0
}

/**
 * Works out the viewer's counter: the picture's place among the gallery's, or none for a gallery of one.
 *
 * @param state - The viewer's state.
 * @returns The words, or `null` in the single-image form.
 *
 * @example
 * ```ts
 * counterOf({ ...initialViewerState(8), index: 2 }) // => '3 of 8'
 * counterOf(initialViewerState(1)) // => null
 * ```
 */
export function counterOf(state: ViewerState): string | null {
  // One picture has no place among others
  if (state.total <= 1) {
    return null
  }
  return `${state.index + 1} of ${state.total}`
}

/**
 * Works out how much larger than its own size the picture is drawn.
 *
 * @param state - The viewer's state.
 * @returns The factor, from 1.
 *
 * @example
 * ```ts
 * zoomOf(initialViewerState(8)) // => 1
 * ```
 */
export function zoomOf(state: ViewerState): number {
  return ZOOM_STEPS[state.zoomStep] ?? 1
}

/**
 * The viewer's reducer. A move to another picture starts at its own size again.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * viewerReducer(initialViewerState(8), { type: 'open', index: 2 }).index // => 2
 * ```
 */
export function viewerReducer(
  state: ViewerState,
  action: ViewerAction,
): ViewerState {
  // Each kind of action changes the viewer in its own way
  switch (action.type) {
    case 'open':
      return { ...state, isOpen: true, index: action.index, zoomStep: 0 }
    case 'close':
      // The index stays, so that focus can return to the tile that was last shown
      return { ...state, isOpen: false, zoomStep: 0 }
    case 'previous':
      return canGoPrevious(state)
        ? { ...state, index: state.index - 1, zoomStep: 0 }
        : state
    case 'next':
      return canGoNext(state)
        ? { ...state, index: state.index + 1, zoomStep: 0 }
        : state
    case 'zoom-in':
      return canZoomIn(state)
        ? { ...state, zoomStep: state.zoomStep + 1 }
        : state
    case 'zoom-out':
      return canZoomOut(state)
        ? { ...state, zoomStep: state.zoomStep - 1 }
        : state
    case 'set-total':
      return { ...initialViewerState(action.total) }
  }
}
