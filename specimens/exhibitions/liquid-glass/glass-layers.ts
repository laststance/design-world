import type { CSSProperties } from 'react'

/** One layer of the glass look: its name, what it adds, and the CSS that draws it. */
interface GlassLayer {
  readonly id: 'blur' | 'tint' | 'highlight' | 'edge' | 'shadow'
  readonly name: string
  /** What the layer adds to the glass, in a sentence. */
  readonly adds: string
}

/**
 * The five layers of the glass look, from the one that works on what is behind the glass to the one that lifts it off
 * the page. Each is a CSS property of its own, so each can be turned off alone: `backdrop-filter` for the blur
 * (MDN), a translucent `background` for the tint, an inset `box-shadow` and a gradient for the highlight, a `border`
 * for the edge, and an outer `box-shadow` for the shadow.
 */
export const GLASS_LAYERS: readonly GlassLayer[] = [
  {
    id: 'blur',
    name: 'Blur',
    adds: 'Smears what is behind the glass, so the words on it stay readable.',
  },
  {
    id: 'tint',
    name: 'Tint',
    adds: 'A thin wash of colour that lifts the glass off the picture and sets its tone.',
  },
  {
    id: 'highlight',
    name: 'Highlight',
    adds: 'A bright line along the top and a soft fade below it, like light on a curved surface.',
  },
  {
    id: 'edge',
    name: 'Edge',
    adds: 'A hairline border that draws where the glass ends.',
  },
  {
    id: 'shadow',
    name: 'Shadow',
    adds: 'A soft shadow under the glass, so that it reads as floating above the content.',
  },
]

/** The id of one layer. */
export type LayerId = GlassLayer['id']

/** Which layers are on. */
export type LayersOn = Readonly<Record<LayerId, boolean>>

/** Every layer on: the glass look whole. */
export const ALL_LAYERS_ON: LayersOn = {
  blur: true,
  tint: true,
  highlight: true,
  edge: true,
  shadow: true,
}

/** Every layer off: an element that paints nothing of its own. */
export const ALL_LAYERS_OFF: LayersOn = {
  blur: false,
  tint: false,
  highlight: false,
  edge: false,
  shadow: false,
}

/** The CSS each layer sets, as the stylesheet of the glass writes it. */
const BLUR = 'blur(16px) saturate(170%)'
const TINT = 'rgb(255 255 255 / 14%)'
const HIGHLIGHT_GRADIENT =
  'linear-gradient(180deg, rgb(255 255 255 / 34%), rgb(255 255 255 / 0%) 55%)'
const HIGHLIGHT_LINE = 'inset 0 1px 0 rgb(255 255 255 / 70%)'
const EDGE = '1px solid rgb(255 255 255 / 55%)'
const SHADOW = '0 18px 40px rgb(5 8 40 / 45%)'

/**
 * Lists the shadows of the glass that are on, in the order they are painted: the highlight's inset line, then the
 * outer shadow.
 *
 * @param layers - Which layers are on.
 * @returns The `box-shadow` values, none for a glass without a highlight and a shadow.
 */
function shadowsOf(layers: LayersOn): string[] {
  return [
    ...(layers.highlight ? [HIGHLIGHT_LINE] : []),
    ...(layers.shadow ? [SHADOW] : []),
  ]
}

/**
 * Works out the style of the glass for the layers that are on: each layer sets its own property, and a layer that is off
 * sets none. The "Turn each layer on and off" piece and the "Where glass belongs" piece call it for every render.
 *
 * @param layers - Which layers are on.
 * @returns The inline style of the glass: the prefixed `backdrop-filter` too, for the Safari that still needs it.
 *
 * @example
 * ```ts
 * glassStyle(ALL_LAYERS_OFF).backdropFilter // => undefined
 * glassStyle(ALL_LAYERS_ON).border // => '1px solid rgb(255 255 255 / 55%)'
 * ```
 */
export function glassStyle(layers: LayersOn): CSSProperties {
  const shadows = shadowsOf(layers)
  return {
    backdropFilter: layers.blur ? BLUR : undefined,
    WebkitBackdropFilter: layers.blur ? BLUR : undefined,
    backgroundColor: layers.tint ? TINT : 'transparent',
    backgroundImage: layers.highlight ? HIGHLIGHT_GRADIENT : undefined,
    border: layers.edge ? EDGE : '1px solid transparent',
    boxShadow: shadows.length > 0 ? shadows.join(', ') : 'none',
  }
}

/**
 * Writes the declarations the layers that are on add, one for each property, as they would stand in a stylesheet.
 *
 * @param layers - Which layers are on.
 * @returns One line for each declaration; none while every layer is off.
 *
 * @example
 * ```ts
 * glassDeclarations({ ...ALL_LAYERS_OFF, blur: true }) // => ['backdrop-filter: blur(16px) saturate(170%);']
 * ```
 */
export function glassDeclarations(layers: LayersOn): string[] {
  const shadows = shadowsOf(layers)
  return [
    ...(layers.blur ? [`backdrop-filter: ${BLUR};`] : []),
    ...(layers.tint ? [`background-color: ${TINT};`] : []),
    ...(layers.highlight ? [`background-image: ${HIGHLIGHT_GRADIENT};`] : []),
    ...(layers.edge ? [`border: ${EDGE};`] : []),
    ...(shadows.length > 0 ? [`box-shadow: ${shadows.join(', ')};`] : []),
  ]
}

/**
 * Names the layers that are on, in the order of the layers, for the piece's live region.
 *
 * @param layers - Which layers are on.
 * @returns The names joined by commas, or `none` while every layer is off.
 *
 * @example
 * ```ts
 * layersOnWords({ ...ALL_LAYERS_OFF, blur: true, edge: true }) // => 'Blur, Edge'
 * ```
 */
export function layersOnWords(layers: LayersOn): string {
  const names = GLASS_LAYERS.filter(({ id }) => layers[id]).map(
    ({ name }) => name,
  )
  return names.length > 0 ? names.join(', ') : 'none'
}

/**
 * Cuts a declaration of the glass into the tokens a line may break between: its words, with a colour function and the
 * comma or the stop after it kept whole (`rgb(255 255 255 / 40%),`), so that the readout never breaks inside a
 * function's name or inside one value (#969). Called by the "Turn each layer on and off" piece for each line of its CSS.
 *
 * @param declaration - One declaration, as {@link glassDeclarations} writes it.
 * @returns Its tokens, in order; joined by spaces they give the declaration back.
 *
 * @example
 * ```ts
 * codeTokensOf('border: 1px solid rgb(255 255 255 / 55%);') // => ['border:', '1px', 'solid', 'rgb(255 255 255 / 55%);']
 * ```
 */
export function codeTokensOf(declaration: string): string[] {
  return Array.from(
    declaration.matchAll(/rgba?\([^)]*\)\S*|\S+/gu),
    ([token]) => token,
  )
}
