import { useId } from 'react'
import type { ReactElement } from 'react'

import { SOURCE_SIZE, scaleOf } from './crop-geometry.ts'
import type { Size, View } from './crop-geometry.ts'

/** The ids of the picture's gradients and clip, made from one prefix so that two pictures on a page share none. */
function idsOf(prefix: string): {
  sky: string
  sea: string
  glow: string
  sun: string
} {
  return {
    sky: `${prefix}-sky`,
    sea: `${prefix}-sea`,
    glow: `${prefix}-glow`,
    sun: `${prefix}-sun`,
  }
}

/** The stars of the sky: where each one stands and how big. */
const STARS = [
  { x: 70, y: 60, r: 3 },
  { x: 150, y: 120, r: 2 },
  { x: 230, y: 50, r: 2.5 },
  { x: 340, y: 100, r: 2 },
  { x: 430, y: 40, r: 3 },
  { x: 520, y: 140, r: 2 },
  { x: 600, y: 70, r: 2.5 },
  { x: 1010, y: 60, r: 2 },
  { x: 1090, y: 130, r: 3 },
  { x: 1150, y: 50, r: 2 },
] as const

/** The stripes of the sun's reflection on the sea: their rows and how wide each is. */
const REFLECTIONS = [
  { y: 480, width: 160 },
  { y: 505, width: 130 },
  { y: 532, width: 190 },
  { y: 562, width: 110 },
  { y: 594, width: 150 },
  { y: 630, width: 90 },
  { y: 668, width: 120 },
] as const

/** The waves of the sea: the left end and the row of each one. */
const WAVES = [
  { x: 60, y: 520 },
  { x: 260, y: 560 },
  { x: 430, y: 600 },
  { x: 80, y: 650 },
  { x: 940, y: 540 },
  { x: 1020, y: 610 },
  { x: 700, y: 700 },
  { x: 300, y: 730 },
  { x: 1000, y: 735 },
] as const

/**
 * The picture the cropper crops, drawn in code in a 1200 by 800 space: a dusk over a harbour with a sun on the horizon,
 * two ranges of hills, a lighthouse on the left, a sailing boat in the middle, a buoy and rocks in the foreground, and
 * stars and a moon at the top. It is detailed enough that a crop visibly changes what is kept, and it is no photo and
 * shows no real place, product or person.
 *
 * {@link CropPicture} draws it under the box and {@link CropFigure} under the preview.
 *
 * @param props - The prefix that makes the ids of its gradients its own.
 * @returns The picture's shapes, to put in an `<svg>` or a `<g>`.
 *
 * @example
 * ```tsx
 * <svg viewBox="0 0 1200 800"><Scene prefix="stage" /></svg>
 * ```
 */
function Scene({ prefix }: { readonly prefix: string }): ReactElement {
  const ids = idsOf(prefix)
  return (
    <>
      <defs>
        <linearGradient id={ids.sky} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#1e1b4b" />
          <stop offset="0.55" stopColor="#7e22ce" />
          <stop offset="0.85" stopColor="#f97316" />
          <stop offset="1" stopColor="#fde68a" />
        </linearGradient>
        <linearGradient id={ids.sea} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#0e7490" />
          <stop offset="1" stopColor="#082f49" />
        </linearGradient>
        <radialGradient id={ids.glow}>
          <stop offset="0" stopColor="#fef3c7" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fb923c" stopOpacity="0" />
        </radialGradient>
        <clipPath id={ids.sun}>
          <rect height="80" width="1200" x="0" y="400" />
        </clipPath>
      </defs>
      <rect fill={`url(#${ids.sky})`} height="460" width="1200" />
      {STARS.map((star) => (
        <circle
          cx={star.x}
          cy={star.y}
          fill="#fef9c3"
          key={`${String(star.x)}-${String(star.y)}`}
          r={star.r}
        />
      ))}
      <path d="M1090 150a46 46 0 1 0 38 74a36 36 0 1 1-38-74z" fill="#fef9c3" />
      <circle cx="800" cy="440" fill={`url(#${ids.glow})`} r="230" />
      <g clipPath={`url(#${ids.sun})`}>
        <circle cx="800" cy="450" fill="#fff7ed" r="84" />
      </g>
      <ellipse
        cx="330"
        cy="230"
        fill="#c084fc"
        opacity="0.55"
        rx="150"
        ry="22"
      />
      <ellipse
        cx="420"
        cy="258"
        fill="#a855f7"
        opacity="0.5"
        rx="120"
        ry="16"
      />
      <ellipse
        cx="940"
        cy="200"
        fill="#fdba74"
        opacity="0.6"
        rx="140"
        ry="20"
      />
      <path
        d="M0 460L120 330L210 400L330 290L450 410L560 350L690 460z"
        fill="#4c1d95"
      />
      <path
        d="M690 460L810 380L930 430L1040 340L1200 450V460z"
        fill="#581c87"
      />
      <path d="M0 460C150 410 300 420 430 460z" fill="#3b0764" />
      <path d="M760 460C880 420 1040 430 1200 460z" fill="#2e1065" />
      <rect fill={`url(#${ids.sea})`} height="340" width="1200" y="460" />
      {REFLECTIONS.map((stripe) => (
        <rect
          fill="#fde68a"
          height="6"
          key={stripe.y}
          opacity="0.75"
          rx="3"
          width={stripe.width}
          x={800 - stripe.width / 2}
          y={stripe.y}
        />
      ))}
      {WAVES.map((wave) => (
        <path
          d={`M${String(wave.x)} ${String(wave.y)}q22 -14 44 0t44 0`}
          fill="none"
          key={`${String(wave.x)}-${String(wave.y)}`}
          opacity="0.5"
          stroke="#67e8f9"
          strokeLinecap="round"
          strokeWidth="4"
        />
      ))}
      <path d="M40 800L90 650L170 610L260 640L330 800z" fill="#1c1917" />
      <path d="M0 800L0 700L80 690L120 800z" fill="#292524" />
      <rect fill="#f5f5f4" height="190" width="46" x="176" y="420" />
      <rect fill="#dc2626" height="34" width="46" x="176" y="450" />
      <rect fill="#dc2626" height="34" width="46" x="176" y="520" />
      <rect fill="#292524" height="30" width="62" x="168" y="396" />
      <path d="M168 396L199 360L230 396z" fill="#dc2626" />
      <rect fill="#fde047" height="20" width="26" x="186" y="402" />
      <path d="M199 411L420 380L420 440z" fill="#fde047" opacity="0.18" />
      <path d="M560 640L700 640L670 680L590 680z" fill="#78350f" />
      <rect fill="#451a03" height="150" width="5" x="628" y="490" />
      <path d="M634 495L700 625L634 625z" fill="#fef3c7" />
      <path d="M622 520L622 625L570 625z" fill="#fbbf24" />
      <path d="M620 485L660 497L620 509z" fill="#ef4444" />
      <path d="M1040 700a26 26 0 1 1 52 0v40h-52z" fill="#ea580c" />
      <rect fill="#fafafa" height="12" width="52" x="1040" y="716" />
      <rect fill="#44403c" height="30" width="6" x="1063" y="672" />
      <circle cx="1066" cy="668" fill="#fde047" r="7" />
      <path
        d="M880 330q14 -14 28 0q14 -14 28 0"
        fill="none"
        stroke="#1e1b4b"
        strokeLinecap="round"
        strokeWidth="4"
      />
      <path
        d="M960 290q10 -10 20 0q10 -10 20 0"
        fill="none"
        stroke="#1e1b4b"
        strokeLinecap="round"
        strokeWidth="4"
      />
      <path
        d="M520 250q9 -9 18 0q9 -9 18 0"
        fill="none"
        stroke="#1e1b4b"
        strokeLinecap="round"
        strokeWidth="3"
      />
    </>
  )
}

/** The words that stand in for the picture for a reader who cannot see it. */
export const PICTURE_DESCRIPTION =
  'A picture drawn by this page: a dusk over a harbour, with a lighthouse on the left, a sailing boat in the middle, a low sun on the horizon, hills behind it, and a buoy and a moon in the corners'

/**
 * Gives the transform that places the picture in the frame: its centre moved by the pan, turned by the quarter turns
 * and the straightening, and drawn at the scale that covers the frame at the zoom.
 *
 * @param view - The picture's place.
 * @param frame - The frame's size.
 * @returns The value of an SVG `transform` attribute.
 *
 * @example
 * ```ts
 * pictureTransformOf({ turns: 0, straighten: 0, zoom: 100, pan: { x: 0, y: 0 } }, { width: 1200, height: 800 }) // => 'translate(600 400) rotate(0) scale(1) translate(-600 -400)'
 * ```
 */
function pictureTransformOf(view: View, frame: Size): string {
  const centreX = frame.width / 2 + view.pan.x
  const centreY = frame.height / 2 + view.pan.y
  const angle = view.turns * 90 + view.straighten
  return `translate(${String(centreX)} ${String(centreY)}) rotate(${String(angle)}) scale(${String(scaleOf(view))}) translate(${String(-SOURCE_SIZE.width / 2)} ${String(-SOURCE_SIZE.height / 2)})`
}

/** What {@link CropPicture} draws. */
interface CropPictureProps {
  /** The picture's place in the frame. */
  readonly view: View
  /** The frame's size. */
  readonly frame: Size
}

/**
 * The picture in its place: the scene turned, zoomed and moved as the view says. The stage and the figures each draw
 * it in an `<svg>` of their own, so each gets its own ids.
 *
 * @param props - The picture's place and the frame's size.
 * @returns The group.
 *
 * @example
 * ```tsx
 * <svg viewBox="0 0 1200 800"><CropPicture frame={{ width: 1200, height: 800 }} view={view} /></svg>
 * ```
 */
export function CropPicture({ view, frame }: CropPictureProps): ReactElement {
  const prefix = useId()
  return (
    <g transform={pictureTransformOf(view, frame)}>
      <Scene prefix={prefix} />
    </g>
  )
}
