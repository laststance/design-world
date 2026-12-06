import { useState } from 'react'
import type { CSSProperties, ReactElement } from 'react'

import { CheckMark } from '../shared/CheckMark.tsx'
import { CONTROL_ROW, PILL, SENTENCE } from '../shared/class-names.ts'
import { useMediaQuery } from '../shared/use-media-query.ts'

import { Backdrop } from './Backdrop.tsx'
import { ALL_LAYERS_ON, glassStyle } from './glass-layers.ts'

/** What can be glass: the controls alone, or the controls and the content too. */
const SCOPES = [
  { id: 'controls', label: 'Controls only' },
  { id: 'content', label: 'Controls and content' },
] as const

/** The id of one scope. */
type ScopeId = (typeof SCOPES)[number]['id']

/** The media query of a reader who asked their system to reduce transparency (MDN, `prefers-reduced-transparency`). */
const REDUCED_TRANSPARENCY_QUERY = '(prefers-reduced-transparency: reduce)'

/** The made-up page the glass sits over: neutral cards of words, with nothing of a real product in them. */
const CARDS = [
  {
    title: 'Morning notes',
    text: 'Seeds went in on Monday. The first shoots are a hand high.',
  },
  {
    title: 'Reading list',
    text: 'Three short essays on maps, one on bridges, one on bread.',
  },
  {
    title: 'Plans for Friday',
    text: 'Clear the desk, send the invoice, walk by the river.',
  },
  {
    title: 'Shopping',
    text: 'Oats, lemons, a new notebook, two light bulbs.',
  },
  {
    title: 'Trip ideas',
    text: 'A night train north, a day of hills, a slow way back.',
  },
  {
    title: 'Recipes',
    text: 'Flatbread with herbs, lentil soup, a plain tomato sauce.',
  },
]

/** A surface that is not glass: solid and dark, as the glass turns when transparency is reduced. */
const SOLID: CSSProperties = {
  background: 'rgb(30 34 66)',
  border: '1px solid rgb(255 255 255 / 30%)',
  boxShadow: '0 18px 40px rgb(5 8 40 / 45%)',
}

/**
 * Says what the reader is looking at, in a sentence for the live region.
 *
 * @param scope - What is glass.
 * @param isSolid - Whether transparency is reduced.
 * @returns The sentence.
 */
function sentenceFor(scope: ScopeId, isSolid: boolean): string {
  // With transparency reduced, every surface is solid
  if (isSolid) {
    return 'Transparency is reduced: every surface is solid, and the bar keeps its place and its edge, so the layers are still told apart.'
  }
  return scope === 'controls'
    ? 'Only the tab bar is glass. The cards are solid, so you can tell what you read from what you press, and the page scrolls into view under the bar.'
    : 'The cards are glass too. Words sit on a blurred picture, and the bar and the cards look alike: nothing says which is content and which is a control.'
}

/**
 * "Where glass belongs": a made-up page that scrolls under a tab bar of glass. A choice makes the cards glass too, which
 * shows why Apple's Human Interface Guidelines keep Liquid Glass for the layer of controls and navigation and use
 * standard materials in the content layer. A switch reduces transparency, the way a system setting does: every glass
 * surface turns solid. The switch starts from the reader's own setting, when the browser reports one.
 *
 * Operable by mouse, keyboard and touch: the choices are native buttons of 44px on a touch screen, and the page is a
 * scrollable region that takes the Tab key and the arrow keys. Nothing moves by itself, so a reader who asked for less
 * motion sees the same piece. The live region says what the reader is looking at.
 *
 * Rendered by `pages/exhibitions/_PieceWithHost.astro` through the piece host, for the piece
 * `liquid-glass-layer-by-layer--belongs`.
 *
 * @returns The piece.
 *
 * @example
 * ```tsx
 * <Belongs />
 * ```
 */
export default function Belongs(): ReactElement {
  const [scope, setScope] = useState<ScopeId>('controls')
  const systemWantsSolid = useMediaQuery(REDUCED_TRANSPARENCY_QUERY)
  // The reader's own press on the switch outranks the system setting from then on
  const [pressedSolid, setPressedSolid] = useState<boolean | null>(null)
  const isSolid = pressedSolid ?? systemWantsSolid
  const glass = isSolid ? SOLID : glassStyle(ALL_LAYERS_ON)
  const cardSurface: CSSProperties =
    scope === 'content' ? glass : { background: 'rgb(36 40 72)' }

  return (
    <div
      className="grid gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:items-start"
      data-glass-scope={scope}
      data-piece="belongs"
      data-solid={isSolid}
    >
      <div className="relative mx-auto h-[420px] w-full max-w-[340px] overflow-hidden rounded-[28px] border border-[var(--line-2)]">
        <Backdrop id="vivid" />
        {/* The page is a Tab stop and the frame clips: its box stands 8 px inside the frame's padding edge, so that the focus mark's 4 px of ring is not cut. Its corners are concentric with the frame's (28 px at the border edge, 9 px out: 28 - 9 = 19 px), so that the ring and the scrolled content follow the frame's arc */}
        <div
          aria-label="Sample page. Scroll it to see what passes under the bar."
          className="absolute inset-2 overflow-y-auto rounded-[19px] px-2 pb-28 pt-3"
          role="region"
          tabIndex={0}
        >
          <ul className="flex flex-col gap-3">
            {CARDS.map((card) => (
              <li
                className="rounded-[18px] p-4 text-white"
                key={card.title}
                style={cardSurface}
              >
                <p className="text-[16px] font-medium">{card.title}</p>
                <p className="mt-1 text-[16px] leading-snug">{card.text}</p>
              </li>
            ))}
          </ul>
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-x-3 bottom-3 flex h-14 items-center justify-around rounded-[28px] text-[16px] font-medium text-white"
          style={glass}
        >
          <span>Home</span>
          <span>Browse</span>
          <span>Library</span>
        </div>
      </div>

      <div className="flex flex-col gap-5">
        <div aria-label="What is glass" role="group">
          <p className="mb-2 text-[14px] text-[var(--fg-2)]">What is glass</p>
          <div className={CONTROL_ROW}>
            {SCOPES.map((choice) => (
              <button
                aria-pressed={scope === choice.id}
                className={PILL}
                key={choice.id}
                onClick={() => {
                  setScope(choice.id)
                }}
                type="button"
              >
                <CheckMark isOn={scope === choice.id} />
                {choice.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <button
            aria-checked={isSolid}
            className={PILL}
            onClick={() => {
              setPressedSolid(!isSolid)
            }}
            role="switch"
            type="button"
          >
            <CheckMark isOn={isSolid} />
            Reduce transparency
          </button>
        </div>
        <p className={SENTENCE} role="status">
          {sentenceFor(scope, isSolid)}
        </p>
      </div>
    </div>
  )
}
