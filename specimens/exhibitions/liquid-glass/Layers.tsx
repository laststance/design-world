import { useState } from 'react'
import type { ReactElement } from 'react'

import { CheckMark } from '../shared/CheckMark.tsx'
import { CONTROL_ROW, PILL, SENTENCE } from '../shared/class-names.ts'

import { Backdrop, BACKDROPS, wordsOnGlass } from './Backdrop.tsx'
import type { BackdropId } from './Backdrop.tsx'
import {
  ALL_LAYERS_OFF,
  ALL_LAYERS_ON,
  GLASS_LAYERS,
  glassDeclarations,
  glassStyle,
  layersOnWords,
} from './glass-layers.ts'
import type { LayerId, LayersOn } from './glass-layers.ts'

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
        <div
          className="mt-3 min-h-[132px] rounded-[14px] bg-[var(--s1)] p-4 font-mono text-[14px] leading-6 text-[var(--fg-2)]"
          data-css=""
        >
          <span className="block">{'.glass {'}</span>
          {declarations.length > 0 ? (
            declarations.map((declaration) => (
              <span
                className="block pl-8 -indent-4 [overflow-wrap:anywhere]"
                key={declaration}
              >
                {declaration}
              </span>
            ))
          ) : (
            <span className="block pl-8 -indent-4">
              {'/* no layer on: nothing of its own is painted */'}
            </span>
          )}
          <span className="block">{'}'}</span>
        </div>
      </div>

      <div className="flex flex-col gap-5">
        <p className={SENTENCE} role="status">
          Layers on: {onWords}.
        </p>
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
