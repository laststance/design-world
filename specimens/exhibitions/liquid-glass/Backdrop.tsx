import type { CSSProperties, ReactElement } from 'react'

/** The backdrops the glass is shown over. */
export const BACKDROPS = [
  { id: 'vivid', label: 'Vivid' },
  { id: 'plain', label: 'Plain' },
  { id: 'light', label: 'Light' },
] as const

/** The id of one backdrop. */
export type BackdropId = (typeof BACKDROPS)[number]['id']

/** What each backdrop paints under its shapes. */
const GROUNDS: Readonly<Record<BackdropId, string>> = {
  vivid:
    'radial-gradient(40% 60% at 20% 30%, #ff7ac0 0, transparent 62%), radial-gradient(42% 66% at 80% 22%, #4aa8ff 0, transparent 62%), radial-gradient(50% 70% at 58% 100%, #7b6cff 0, transparent 60%), radial-gradient(36% 56% at 10% 100%, #ffc27a 0, transparent 58%), #1a2460',
  plain: '#1a2460',
  light: 'linear-gradient(135deg, #e7f0ff 0%, #fff4dc 100%)',
}

/** The colour of the stripes and the lines drawn over each ground: sharp detail, so that a blur of it can be seen. */
const DETAILS: Readonly<Record<BackdropId, string>> = {
  vivid: 'rgb(255 255 255 / 60%)',
  plain: 'rgb(255 255 255 / 14%)',
  light: 'rgb(20 30 80 / 55%)',
}

/**
 * Gives the colour of words set on the glass over a backdrop: dark on the light backdrop, white on the others, so that
 * the words stay readable whichever backdrop the reader picks.
 *
 * @param id - The backdrop.
 * @returns The colour.
 *
 * @example
 * ```ts
 * wordsOnGlass('light') // => '#0b1033'
 * ```
 */
export function wordsOnGlass(id: BackdropId): string {
  return id === 'light' ? '#0b1033' : '#ffffff'
}

/** A shape of the backdrop, placed by percentages so that the picture scales with the box it fills. */
function shapeStyle(shape: CSSProperties): CSSProperties {
  return { position: 'absolute', ...shape }
}

/**
 * A picture made for the exhibition to put glass over: a gradient with stripes, lines and discs. It carries sharp
 * detail on purpose, because a blur is only visible against detail. It fills the box it is put in, is hidden from
 * assistive technology, and never moves.
 *
 * The three pieces of "Liquid Glass, taken apart layer by layer" use it as the content under the glass.
 *
 * @param props - Which backdrop to draw.
 * @returns The picture.
 *
 * @example
 * ```tsx
 * <div className="relative h-72"><Backdrop id="vivid" /></div>
 * ```
 */
export function Backdrop({ id }: { readonly id: BackdropId }): ReactElement {
  const detail = DETAILS[id]
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden"
      style={{ background: GROUNDS[id] }}
    >
      <span
        style={shapeStyle({
          inset: 0,
          backgroundImage: `repeating-linear-gradient(90deg, ${detail} 0 2px, transparent 2px 22px)`,
        })}
      />
      <span
        style={shapeStyle({
          left: '8%',
          top: '12%',
          width: '20%',
          aspectRatio: '1',
          borderRadius: '50%',
          background: id === 'light' ? '#ff9a6b' : '#ffd166',
        })}
      />
      <span
        style={shapeStyle({
          right: '10%',
          bottom: '14%',
          width: '26%',
          aspectRatio: '1',
          borderRadius: '50%',
          background: id === 'light' ? '#5b8cff' : '#2ee6a6',
        })}
      />
      {[18, 38, 58, 78].map((top) => (
        <span
          key={top}
          style={shapeStyle({
            left: '6%',
            top: `${top}%`,
            width: `${40 + (top % 30)}%`,
            height: '3%',
            borderRadius: '999px',
            background: detail,
          })}
        />
      ))}
    </div>
  )
}
