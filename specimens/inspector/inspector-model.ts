/** The names of the made-up design tokens a fill can be bound to. */
type TokenName = 'surface-primary' | 'accent' | 'ink'

/** A fill: bound to a token, which gives the layer the token's name, or a plain colour written as hex. */
type Fill =
  | { readonly kind: 'token'; readonly token: TokenName }
  | { readonly kind: 'hex'; readonly hex: string }

/** How a frame lays out what is inside it. */
export type LayoutMode = 'free' | 'column' | 'row'

/** The numbers a field can edit. */
export type NumberProp = 'x' | 'y' | 'w' | 'h' | 'radius' | 'opacity' | 'gap'

/** The titled sections of the inspector, in the order they stand. */
export type SectionId = 'position' | 'layout' | 'size' | 'appearance' | 'fill'

/** One layer of the made-up canvas: a frame, or a shape inside a frame. */
export interface Layer {
  /** The layer's id. */
  readonly id: string
  /** The layer's name, as the list writes it. */
  readonly name: string
  /** Whether the layer is a frame or a shape inside one. */
  readonly kind: 'frame' | 'child'
  /** The id of the frame a shape stands in, or `null` for a frame. */
  readonly parentId: string | null
  /** The left edge, from the canvas for a frame and from its frame for a shape. */
  readonly x: number
  /** The top edge, measured as the left edge is. */
  readonly y: number
  /** The width. */
  readonly w: number
  /** The height. */
  readonly h: number
  /** The radius of the corners. */
  readonly radius: number
  /** The opacity, in percent. */
  readonly opacity: number
  /** The fill. */
  readonly fill: Fill
  /** How a frame lays out its shapes; a shape keeps `free`. */
  readonly layout: LayoutMode
  /** The gap between the shapes of a laid-out frame. */
  readonly gap: number
}

/** What the specimen holds. */
export interface InspectorState {
  /** The layers, frames first and each frame's shapes after it. */
  readonly layers: readonly Layer[]
  /** The id of the chosen layer, or `null`. */
  readonly selectedId: string | null
  /** The shade each token has now, as a place in its list of shades. */
  readonly shades: Readonly<Record<TokenName, number>>
  /** The sections the reader has folded. */
  readonly closedSections: readonly SectionId[]
}

/** What a reader can do. */
export type InspectorAction =
  | { readonly type: 'select'; readonly id: string | null }
  | {
      readonly type: 'setNumber'
      readonly id: string
      readonly prop: NumberProp
      readonly value: number
    }
  | {
      readonly type: 'setLayout'
      readonly id: string
      readonly layout: LayoutMode
    }
  | {
      readonly type: 'bindToken'
      readonly id: string
      readonly token: TokenName
    }
  | { readonly type: 'detachFill'; readonly id: string }
  | { readonly type: 'setHex'; readonly id: string; readonly hex: string }
  | { readonly type: 'nextShade'; readonly token: TokenName }
  | { readonly type: 'toggleSection'; readonly section: SectionId }

/** The width and height of the made-up canvas, in design pixels. */
export const CANVAS_SIZE = { width: 960, height: 480 } as const

/** The tokens, in the order the inspector offers them. */
export const TOKEN_NAMES: readonly TokenName[] = [
  'surface-primary',
  'accent',
  'ink',
]

/** The shades each token can take: changing the shade changes every layer bound to the token. */
export const TOKEN_SHADES: Readonly<Record<TokenName, readonly string[]>> = {
  'surface-primary': ['#f4efe6', '#e8dfcd', '#fbf8f1'],
  accent: ['#2f6f5a', '#3d8a70', '#245646'],
  ink: ['#1d211f', '#2d3330', '#111413'],
}

/** The range each number may take; a value outside it is brought to the nearest end. */
const LIMITS: Readonly<Record<NumberProp, { min: number; max: number }>> = {
  x: { min: -2000, max: 2000 },
  y: { min: -2000, max: 2000 },
  w: { min: 8, max: 2000 },
  h: { min: 8, max: 2000 },
  radius: { min: 0, max: 1000 },
  opacity: { min: 0, max: 100 },
  gap: { min: 0, max: 200 },
}

/** The sections of a frame, and of a shape, which has no layout. */
const FRAME_SECTIONS: readonly SectionId[] = [
  'position',
  'layout',
  'size',
  'appearance',
  'fill',
]
const CHILD_SECTIONS: readonly SectionId[] = [
  'position',
  'size',
  'appearance',
  'fill',
]

/**
 * Builds the made-up canvas: three frames, and a shape or two in each, with fills bound to tokens.
 *
 * Called by {@link initialInspectorState}.
 *
 * @returns The layers, frames first with their shapes after.
 *
 * @example
 * ```ts
 * firstLayers().length // => 7
 * ```
 */
function firstLayers(): Layer[] {
  const frame = (
    id: string,
    name: string,
    x: number,
    layout: LayoutMode,
    fill: Fill,
  ): Layer => ({
    id,
    name,
    kind: 'frame',
    parentId: null,
    x,
    y: 20,
    w: 280,
    h: 440,
    radius: 16,
    opacity: 100,
    fill,
    layout,
    gap: 12,
  })
  const shape = (
    id: string,
    name: string,
    parentId: string,
    box: { x: number; y: number; w: number; h: number; radius: number },
    fill: Fill,
  ): Layer => ({
    id,
    name,
    kind: 'child',
    parentId,
    ...box,
    opacity: 100,
    fill,
    layout: 'free',
    gap: 0,
  })
  const surface: Fill = { kind: 'token', token: 'surface-primary' }
  const accent: Fill = { kind: 'token', token: 'accent' }
  return [
    frame('cover', 'Cover', 20, 'column', surface),
    shape(
      'cover-title',
      'Title block',
      'cover',
      { x: 24, y: 300, w: 232, h: 96, radius: 8 },
      { kind: 'token', token: 'ink' },
    ),
    frame('features', 'Features', 340, 'column', surface),
    shape(
      'card-a',
      'Card A',
      'features',
      { x: 24, y: 24, w: 232, h: 180, radius: 12 },
      accent,
    ),
    shape(
      'card-b',
      'Card B',
      'features',
      { x: 24, y: 220, w: 232, h: 180, radius: 12 },
      accent,
    ),
    frame('closing', 'Closing', 660, 'row', { kind: 'hex', hex: '#1f3d36' }),
    shape(
      'badge',
      'Badge',
      'closing',
      { x: 84, y: 160, w: 112, h: 112, radius: 56 },
      surface,
    ),
  ]
}

/**
 * Gives the state the specimen starts in: Card A chosen, so that the inspector shows a fill bound to a token at once, every
 * section open and every token on its first shade. Pressing the chosen layer again puts the choice away.
 *
 * Called by the specimen's reducer hook as its initial state.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialInspectorState().selectedId // => 'card-a'
 * ```
 */
export function initialInspectorState(): InspectorState {
  return {
    layers: firstLayers(),
    selectedId: 'card-a',
    shades: { 'surface-primary': 0, accent: 0, ink: 0 },
    closedSections: [],
  }
}

/**
 * Finds the chosen layer.
 *
 * @param state - The state.
 * @returns The layer, or `undefined` while nothing is chosen.
 *
 * @example
 * ```ts
 * selectedLayer({ ...initialInspectorState(), selectedId: 'badge' })?.name // => 'Badge'
 * ```
 */
export function selectedLayer(state: InspectorState): Layer | undefined {
  return state.layers.find((layer) => layer.id === state.selectedId)
}

/**
 * Lists the sections the inspector shows for a layer: a shape has no layout section.
 *
 * @param layer - The chosen layer.
 * @returns The sections, in the order they stand.
 *
 * @example
 * ```ts
 * sectionsFor(badge) // => ['position', 'size', 'appearance', 'fill'], for a layer of kind 'child'
 * ```
 */
export function sectionsFor(layer: Layer): readonly SectionId[] {
  return layer.kind === 'frame' ? FRAME_SECTIONS : CHILD_SECTIONS
}

/**
 * Works out the colour a fill gives: the token's present shade, or the hex as written.
 *
 * @param fill - The fill.
 * @param shades - The shade each token has now.
 * @returns The colour as hex.
 *
 * @example
 * ```ts
 * resolveFill({ kind: 'token', token: 'accent' }, { 'surface-primary': 0, accent: 1, ink: 0 }) // => '#3d8a70'
 * ```
 */
export function resolveFill(
  fill: Fill,
  shades: Readonly<Record<TokenName, number>>,
): string {
  // A plain colour is its own value
  if (fill.kind === 'hex') {
    return fill.hex
  }
  return TOKEN_SHADES[fill.token][shades[fill.token]] ?? '#000000'
}

/**
 * Tells whether a text is a hex colour of six digits with its `#`, which is the only form a field takes.
 *
 * @param text - What the reader wrote.
 * @returns Whether it is a colour.
 *
 * @example
 * ```ts
 * isValidHex('#2f6f5a') // => true
 * isValidHex('2f6f5a') // => false
 * ```
 */
export function isValidHex(text: string): boolean {
  return /^#[0-9a-f]{6}$/iu.test(text)
}

/**
 * What the colour field says under a text that {@link isValidHex} turns down: the one sentence of the rule, which the
 * live field of {@link InspectorPanel} and the key's sample of it both show.
 */
export const HEX_RULE = 'Use a # and six digits, such as #2f6f5a.'

/**
 * Counts the layers whose fill is bound to a token.
 *
 * @param state - The state.
 * @param token - The token.
 * @returns How many layers use it.
 *
 * @example
 * ```ts
 * tokenUsers(initialInspectorState(), 'accent') // => 2
 * ```
 */
export function tokenUsers(state: InspectorState, token: TokenName): number {
  return state.layers.filter(
    (layer) => layer.fill.kind === 'token' && layer.fill.token === token,
  ).length
}

/**
 * Brings a number to the range its field allows and to a whole number.
 *
 * @param prop - The number's property.
 * @param value - What the reader asked for.
 * @returns The value the layer takes.
 *
 * @example
 * ```ts
 * clampNumber('opacity', 140) // => 100
 * ```
 */
export function clampNumber(prop: NumberProp, value: number): number {
  const { min, max } = LIMITS[prop]
  return Math.min(max, Math.max(min, Math.round(value)))
}

/**
 * Changes one layer of a state.
 *
 * @param state - The state before.
 * @param id - The layer's id.
 * @param change - What to change in that layer.
 * @returns The state with the layer changed.
 *
 * @example
 * ```ts
 * withLayer(initialInspectorState(), 'badge', { radius: 8 }).layers.length // => 7
 * ```
 */
function withLayer(
  state: InspectorState,
  id: string,
  change: Partial<Layer>,
): InspectorState {
  return {
    ...state,
    layers: state.layers.map((layer) =>
      layer.id === id ? { ...layer, ...change } : layer,
    ),
  }
}

/**
 * Applies what a reader did to the state. A fill that is bound to a token keeps no colour of its own, so changing the
 * token's shade changes every layer bound to it; detaching a fill gives the layer the colour it showed, so that nothing
 * changes at the moment of the detach.
 *
 * @param state - The state before.
 * @param action - What the reader did.
 * @returns The state after.
 *
 * @example
 * ```ts
 * inspectorReducer(initialInspectorState(), { type: 'nextShade', token: 'accent' }).shades.accent // => 1
 * ```
 */
export function inspectorReducer(
  state: InspectorState,
  action: InspectorAction,
): InspectorState {
  // Each kind of action changes one part of the state
  switch (action.type) {
    case 'select': {
      return { ...state, selectedId: action.id }
    }
    case 'setNumber': {
      return withLayer(state, action.id, {
        [action.prop]: clampNumber(action.prop, action.value),
      })
    }
    case 'setLayout': {
      return withLayer(state, action.id, { layout: action.layout })
    }
    case 'bindToken': {
      return withLayer(state, action.id, {
        fill: { kind: 'token', token: action.token },
      })
    }
    case 'detachFill': {
      const layer = state.layers.find((candidate) => candidate.id === action.id)
      // A layer that is gone has nothing to detach
      if (layer === undefined) {
        return state
      }
      return withLayer(state, action.id, {
        fill: { kind: 'hex', hex: resolveFill(layer.fill, state.shades) },
      })
    }
    case 'setHex': {
      // A text that is no colour changes nothing
      if (!isValidHex(action.hex)) {
        return state
      }
      return withLayer(state, action.id, {
        fill: { kind: 'hex', hex: action.hex.toLowerCase() },
      })
    }
    case 'nextShade': {
      return {
        ...state,
        shades: {
          ...state.shades,
          [action.token]:
            (state.shades[action.token] + 1) %
            TOKEN_SHADES[action.token].length,
        },
      }
    }
    case 'toggleSection': {
      return {
        ...state,
        closedSections: state.closedSections.includes(action.section)
          ? state.closedSections.filter((section) => section !== action.section)
          : [...state.closedSections, action.section],
      }
    }
  }
}
