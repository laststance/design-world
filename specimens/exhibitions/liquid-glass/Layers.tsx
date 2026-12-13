import { Fragment, useState } from 'react'
import type { ReactElement } from 'react'

import { CheckMark } from '../shared/CheckMark.tsx'
import { CONTROL_ROW, PILL, SENTENCE } from '../shared/class-names.ts'

import { Backdrop, BACKDROPS, wordsOnGlass } from './Backdrop.tsx'
import type { BackdropId } from './Backdrop.tsx'
import {
  ALL_LAYERS_OFF,
  ALL_LAYERS_ON,
  codeTokensOf,
  GLASS_LAYERS,
  glassDeclarations,
  glassStyle,
  layersOnWords,
} from './glass-layers.ts'
import type { LayerId, LayersOn } from './glass-layers.ts'

/** The declarations of the glass with every layer on: the most lines its CSS holds, at any width. */
const ALL_ON_DECLARATIONS = glassDeclarations(ALL_LAYERS_ON)

/** A line of an invisible copy, its words painted from its `data-line`, so that no second copy of them is text. */
const COPY_LINE = 'block before:content-[attr(data-line)]'

/**
 * "Turn each layer on and off": a glass bar over a picture, five switches for the five layers it is made of (blur,
 * tint, highlight, edge, shadow), and the CSS the layers that are on add. A choice of backdrop shows that the same
 * glass reads differently over a vivid, a plain and a light picture. The glass is our own CSS: `backdrop-filter` for the
 * blur, a translucent `background` for the tint, an inset `box-shadow` and a gradient for the highlight, a `border`
 * for the edge and an outer `box-shadow` for the shadow.
 *
 * Operable by mouse, keyboard and touch: every layer is a switch button and every backdrop a toggle button, each a
 * native `button` of 44px on a touch screen. Nothing moves by itself, so a reader who asked for less motion sees the
 * same piece; the picture is hidden from assistive technology and the live region says which layers are on.
 *
 * Rendered by `pages/exhibitions/_PieceWithHost.astro` through the piece host, for the piece
 * `liquid-glass-layer-by-layer--layers`.
 *
 * @returns The piece.
 *
 * @example
 * ```tsx
 * <Layers />
 * ```
 */
export default function Layers(): ReactElement {
  const [layers, setLayers] = useState<LayersOn>(ALL_LAYERS_ON)
  const [backdrop, setBackdrop] = useState<BackdropId>('vivid')
  const declarations = glassDeclarations(layers)
  const onWords = layersOnWords(layers)

  /** Flips one layer and leaves the others as they are. */
  function toggle(id: LayerId): void {
    setLayers((current) => ({ ...current, [id]: !current[id] }))
  }

  return (
    <div
      className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]"
      data-layers-on={onWords}
      data-piece="layers"
    >
      <div>
        <div
          aria-label={`A glass bar over a ${backdrop} picture. Layers on: ${onWords}.`}
          className="relative h-[300px] overflow-hidden rounded-[14px]"
          role="img"
        >
          <Backdrop id={backdrop} />
          <div
            className="absolute left-1/2 top-1/2 flex h-[84px] w-[min(88%,380px)] -translate-x-1/2 -translate-y-1/2 items-center justify-around rounded-[42px] text-[16px] font-medium"
            style={{ ...glassStyle(layers), color: wordsOnGlass(backdrop) }}
          >
            <span aria-hidden="true">Home</span>
            <span aria-hidden="true">Browse</span>
            <span aria-hidden="true">Library</span>
          </div>
        </div>
        <div className="mt-3 grid min-h-[132px] rounded-[14px] bg-[var(--s1)] p-4 font-mono text-[14px] leading-6 text-[var(--fg-2)]">
          {/* An invisible copy of the CSS with every layer on, the most lines it holds, its words painted by `content: attr(data-line)` so that the page holds no second copy of a declaration: the block keeps that height at every width, so that a switch turned off draws no switch under it upward where the block stands over the switches (#958) */}
          <span
            aria-hidden="true"
            className="invisible col-start-1 row-start-1"
          >
            <span className={COPY_LINE} data-line=".glass {" />
            {ALL_ON_DECLARATIONS.map((declaration) => (
              <Declaration isCopy key={declaration} text={declaration} />
            ))}
            <span className={COPY_LINE} data-line="}" />
          </span>
          <div className="col-start-1 row-start-1" data-css="">
            <span className="block">{'.glass {'}</span>
            {declarations.length > 0 ? (
              declarations.map((declaration) => (
                <Declaration
                  isCopy={false}
                  key={declaration}
                  text={declaration}
                />
              ))
            ) : (
              <span className="block pl-8 -indent-4">
                {'/* no layer on: nothing of its own is painted */'}
              </span>
            )}
            <span className="block">{'}'}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-5">
        <div className="grid">
          {/* An invisible copy of the sentence with every layer on, the longest it says, a paragraph as the sentence is so that it takes the same margins and breaks its lines alike: the cell keeps its room at every width, so that a press that shortens the list moves no switch under the finger (#958) */}
          <p
            aria-hidden="true"
            className={`${SENTENCE} invisible col-start-1 row-start-1 before:content-[attr(data-sentence)]`}
            data-sentence={`Layers on: ${layersOnWords(ALL_LAYERS_ON)}.`}
          />
          <p className={`${SENTENCE} col-start-1 row-start-1`} role="status">
            Layers on: {onWords}.
          </p>
        </div>
        <ul className="flex flex-col gap-3">
          {GLASS_LAYERS.map((layer) => (
            <li className="flex flex-col items-start gap-1" key={layer.id}>
              <button
                aria-checked={layers[layer.id]}
                className={PILL}
                onClick={() => {
                  toggle(layer.id)
                }}
                role="switch"
                type="button"
              >
                <CheckMark isOn={layers[layer.id]} />
                {layer.name}
              </button>
              <span className={SENTENCE}>{layer.adds}</span>
            </li>
          ))}
        </ul>
        <div className={CONTROL_ROW}>
          <button
            className={PILL}
            onClick={() => {
              setLayers(ALL_LAYERS_ON)
            }}
            type="button"
          >
            All on
          </button>
          <button
            className={PILL}
            onClick={() => {
              setLayers(ALL_LAYERS_OFF)
            }}
            type="button"
          >
            All off
          </button>
        </div>
        <div aria-label="Backdrop" role="group">
          <p className="mb-2 text-[14px] text-[var(--fg-2)]">Backdrop</p>
          <div className={CONTROL_ROW}>
            {BACKDROPS.map((choice) => (
              <button
                aria-pressed={backdrop === choice.id}
                className={PILL}
                key={choice.id}
                onClick={() => {
                  setBackdrop(choice.id)
                }}
                type="button"
              >
                <CheckMark isOn={backdrop === choice.id} />
                {choice.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * One declaration of the readout, a line that hangs under its property: each token stays whole on its line, and a line
 * breaks only at the spaces between tokens (`DESIGN.md`, "A code token stays whole on its line"; #969, where a phone
 * broke `linear-gradient` after its hyphen and split `rgb()` values). Rendered by {@link Layers} for the live CSS and for
 * its invisible copy, whose tokens are painted from `data-token` so that no second copy of them is text.
 *
 * @param props - The declaration, and whether the line is the invisible copy.
 * @returns The line.
 *
 * @example
 * ```tsx
 * <Declaration isCopy={false} text="border: 1px solid rgb(255 255 255 / 55%);" />
 * ```
 */
function Declaration({
  text,
  isCopy,
}: {
  text: string
  isCopy: boolean
}): ReactElement {
  return (
    <span className="block pl-8 -indent-4">
      {codeTokensOf(text).map((token, index) => (
        <Fragment key={`${String(index)}:${token}`}>
          {/* A space between two tokens is where the line may break */}
          {index > 0 ? ' ' : ''}
          {isCopy ? (
            <span
              className="whitespace-nowrap before:content-[attr(data-token)]"
              data-token={token}
            />
          ) : (
            <span className="whitespace-nowrap">{token}</span>
          )}
        </Fragment>
      ))}
    </span>
  )
}
