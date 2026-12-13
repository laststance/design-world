import { useId, useState } from 'react'
import type { CSSProperties, ReactElement } from 'react'

import { RANGE, SENTENCE } from '../shared/class-names.ts'

import { Backdrop } from './Backdrop.tsx'
import { GLASS_LAYERS } from './glass-layers.ts'
import type { LayerId } from './glass-layers.ts'

/** The id of one pane of the stack: the backdrop under the glass, or one layer of the glass. */
type PaneId = 'backdrop' | LayerId

/** The panes in the order they are painted, from the bottom: the backdrop, the shadow under the glass, then the glass. */
const PANE_ORDER: readonly PaneId[] = [
  'backdrop',
  'shadow',
  'blur',
  'tint',
  'highlight',
  'edge',
]

/** What the backdrop adds, in the words of the list beside the stack. */
const BACKDROP_PANE = {
  name: 'Backdrop',
  adds: 'The content under the glass. It stays sharp and solid: glass is for controls, never for content.',
}

/** How far apart two panes are at full pull, in pixels. */
const FULL_PULL_GAP_PX = 62

/** How far the stack leans at full pull, in degrees: a flat picture at no pull, a tilted pile at full pull. */
const FULL_PULL_TILT_DEG = 58
const FULL_PULL_TURN_DEG = -24

/**
 * How much smaller the stack is drawn at full pull, and how far it drops, as a share of how far its top pane rises: the
 * six panes and their numbers stay inside the 400px box at every pull and width, where the top two left its top at full
 * pull (#969).
 */
const FULL_PULL_SHRINK = 0.3
const DROP_SHARE_OF_RISE = 0.45

/** How far the eye stands from the pile, in pixels: each pane's own perspective. */
const PERSPECTIVE_PX = 1400

/** The pull the piece starts at, in percent. */
const FIRST_PULL = 60

/** Where the glass sits in the picture, as shares of its box, so that every pane of the glass shares one place. */
const CARD = { left: 12, top: 24, width: 76, height: 50 }

/** The corner radius of the glass, as a share of its box. */
const CARD_RADIUS = '22% / 38%'

/** The shadow of the glass, and the highlight's line and fade, as the "Turn each layer on and off" piece paints them. */
const SHADOW = '0 18px 40px rgb(5 8 40 / 55%)'
const HIGHLIGHT_GRADIENT =
  'linear-gradient(180deg, rgb(255 255 255 / 40%), rgb(255 255 255 / 0%) 55%)'

/**
 * Gives the box of the glass inside a pane, as inline style: every pane of the glass puts its layer in the same box.
 *
 * @returns The style that places the box.
 */
function cardBox(): CSSProperties {
  return {
    position: 'absolute',
    left: `${CARD.left}%`,
    top: `${CARD.top}%`,
    width: `${CARD.width}%`,
    height: `${CARD.height}%`,
    borderRadius: CARD_RADIUS,
  }
}

/**
 * Draws what one pane of the stack paints: the backdrop, or one layer of the glass alone, in the box of the glass.
 * The blur pane paints a blurred copy of the backdrop cut to the glass, which is what `backdrop-filter` shows there.
 *
 * @param props - The pane.
 * @returns What the pane paints.
 */
function PanePicture({ id }: { readonly id: PaneId }): ReactElement {
  // The backdrop is the picture itself
  if (id === 'backdrop') {
    return <Backdrop id="vivid" />
  }
  // The blur pane paints a blurred cut of the backdrop
  if (id === 'blur') {
    // The copy covers the whole picture, put back where it was: minus the glass's own offset, scaled to its size
    return (
      <div className="overflow-hidden" style={cardBox()}>
        <div
          className="absolute"
          style={{
            left: `${(-CARD.left / CARD.width) * 100}%`,
            top: `${(-CARD.top / CARD.height) * 100}%`,
            width: `${(100 / CARD.width) * 100}%`,
            height: `${(100 / CARD.height) * 100}%`,
            filter: 'blur(10px) saturate(170%)',
          }}
        >
          <Backdrop id="vivid" />
        </div>
      </div>
    )
  }
  const layerStyle: Readonly<
    Record<Exclude<PaneId, 'backdrop' | 'blur'>, CSSProperties>
  > = {
    tint: { background: 'rgb(255 255 255 / 14%)' },
    highlight: {
      backgroundImage: HIGHLIGHT_GRADIENT,
      boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 70%)',
    },
    edge: { border: '1px solid rgb(255 255 255 / 70%)' },
    shadow: { boxShadow: SHADOW },
  }
  return <div style={{ ...cardBox(), ...layerStyle[id] }} />
}

/**
 * Gives the words of a pane: the name and what it adds.
 *
 * @param id - The pane.
 * @returns The name and the sentence.
 */
function wordsOfPane(id: PaneId): { name: string; adds: string } {
  // The backdrop has words of its own; each layer of the glass has its own in GLASS_LAYERS
  if (id === 'backdrop') {
    return BACKDROP_PANE
  }
  const layer = GLASS_LAYERS.find((candidate) => candidate.id === id)
  return layer ?? BACKDROP_PANE
}

/**
 * "Pull the layers apart": a stack of six panes, the backdrop and the five layers of the glass, that lies flat at no
 * pull, and as the range is pulled tilts and separates, so that each layer can be seen alone. At no pull the stack is the
 * glass look whole: the same layers, painted one over the other.
 *
 * Operable by mouse, keyboard and touch: the pull is a native range input of 44px, which takes the arrow keys, Home and
 * End, and a finger. Nothing moves by itself and nothing animates: the stack changes only as the reader pulls, so a
 * reader who asked for less motion sees the same piece. The picture is hidden from assistive technology; the list
 * beside it holds the same six layers in words, from the top of the pile to the bottom.
 *
 * Rendered by `pages/exhibitions/_PieceWithHost.astro` through the piece host, for the piece
 * `liquid-glass-layer-by-layer--pull-apart`.
 *
 * @returns The piece.
 *
 * @example
 * ```tsx
 * <PullApart />
 * ```
 */
export default function PullApart(): ReactElement {
  const [pull, setPull] = useState(FIRST_PULL)
  const rangeId = useId()
  const share = pull / 100
  return (
    <div
      className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]"
      data-piece="pull-apart"
      data-pull={pull}
    >
      <div>
        <div
          aria-hidden="true"
          className="relative h-[400px] overflow-hidden rounded-[14px] bg-[var(--s1)]"
        >
          <div
            className="absolute left-1/2 top-1/2 h-[220px] w-[min(78%,420px)]"
            style={{ transform: stackPlaceOf(share) }}
          >
            {PANE_ORDER.map((id, index) => (
              <div
                className="absolute inset-0 rounded-[14px]"
                data-pane={id}
                key={id}
                style={{
                  transform: paneTransformOf(index, share),
                  outline:
                    pull > 0 ? '1px dashed rgb(255 255 255 / 40%)' : 'none',
                }}
              >
                <PanePicture id={id} />
                <span className="absolute left-2 top-2 rounded-full bg-[var(--s2)] px-2 text-[13px] leading-5 text-[var(--fg)] tabular-nums">
                  {index + 1}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-3">
          <label
            className="flex items-baseline justify-between text-[14px] text-[var(--fg-2)]"
            htmlFor={rangeId}
          >
            <span>Pull apart</span>
            <span className="tabular-nums text-[16px] text-[var(--fg)]">
              {pull}%
            </span>
          </label>
          <input
            aria-valuetext={`${pull} percent apart`}
            className={RANGE}
            id={rangeId}
            max={100}
            min={0}
            onChange={(event) => {
              setPull(Number(event.currentTarget.value))
            }}
            step={1}
            type="range"
            value={pull}
          />
        </div>
      </div>

      <ol className="flex flex-col gap-3">
        {PANE_ORDER.map((id, index) => ({ id, number: index + 1 }))
          .reverse()
          .map(({ id, number }) => {
            const words = wordsOfPane(id)
            return (
              <li className={SENTENCE} key={id}>
                <span className="mr-2 inline-block min-w-6 rounded-full bg-[var(--s3)] px-2 text-center text-[13px] leading-6 text-[var(--fg)] tabular-nums">
                  {number}
                </span>
                <span className="font-medium text-[var(--fg)]">
                  {words.name}.
                </span>{' '}
                {words.adds}
              </li>
            )
          })}
      </ol>
    </div>
  )
}

/**
 * Places the stack in its box for a pull: drawn smaller as it opens, and dropped by part of the height its top pane
 * rises, so that the pile stays centred in the box and no pane leaves it (#969). Called by {@link PullApart} at each
 * render; the lean and the turn are each pane's own ({@link paneTransformOf}).
 *
 * @param share - The pull, from 0 (flat) to 1 (full).
 * @returns The CSS transform of the stack, a flat one.
 *
 * @example
 * ```ts
 * stackPlaceOf(0) // => 'translate(-50%, calc(-50% + 0px)) scale(1)'
 * ```
 */
function stackPlaceOf(share: number): string {
  const scale = 1 - FULL_PULL_SHRINK * share
  const rise =
    (PANE_ORDER.length - 1) *
    share *
    FULL_PULL_GAP_PX *
    Math.sin((share * FULL_PULL_TILT_DEG * Math.PI) / 180)
  return `translate(-50%, calc(-50% + ${String(DROP_SHARE_OF_RISE * scale * rise)}px)) scale(${String(scale)})`
}

/**
 * Leans, turns and lifts one pane for a pull, each pane in a perspective of its own. The stack is no `preserve-3d`
 * context: WebKit drew one, as Playwright runs it, as one flat plane, so that the six panes never stood apart (#969,
 * `v1-wd-300`); six panes that each carry the whole transform stand apart in every engine, and the later pane, the higher
 * one, is painted over the one under it. Called by {@link PullApart} for each pane at each render.
 *
 * @param index - The pane's place in the pile, 0 for the backdrop at the bottom.
 * @param share - The pull, from 0 (flat) to 1 (full).
 * @returns The pane's CSS transform.
 *
 * @example
 * ```ts
 * paneTransformOf(5, 1) // => 'perspective(1400px) rotateX(58deg) rotateZ(-24deg) translateZ(310px)'
 * ```
 */
function paneTransformOf(index: number, share: number): string {
  return `perspective(${String(PERSPECTIVE_PX)}px) rotateX(${String(share * FULL_PULL_TILT_DEG)}deg) rotateZ(${String(share * FULL_PULL_TURN_DEG)}deg) translateZ(${String(index * share * FULL_PULL_GAP_PX)}px)`
}
