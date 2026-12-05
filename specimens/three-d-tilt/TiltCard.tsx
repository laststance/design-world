import { useRef } from 'react'
import type { KeyboardEvent, PointerEvent, ReactElement } from 'react'

import { canHover } from '../shared/pointer-kind.ts'

import {
  CARD_CLASS,
  CARD_EASE_CLASS,
  CARD_EYEBROW_CLASS,
  CARD_LINE_CLASS,
  CARD_TITLE_CLASS,
  GLARE_CLASS,
  STAGE_CLASS,
  STRIPES_CLASS,
} from './class-names.ts'
import {
  PERSPECTIVE_PX,
  cardTransform,
  glareOf,
  isTiltKey,
} from './tilt-model.ts'
import type { Tilt, TiltAction, TiltKey } from './tilt-model.ts'

/** What {@link TiltCard} draws. */
interface TiltCardProps {
  /** How far the card is turned. */
  readonly tilt: Tilt
  /** Whether a pointer or a finger is on the card: it follows without easing then. */
  readonly isTracking: boolean
  /** Whether the reader's system asks for less motion: the card then stays flat. */
  readonly isMotionReduced: boolean
  /** Called with the place of a pointer or a finger on the stage. */
  readonly onPoint: (action: Extract<TiltAction, { type: 'point' }>) => void
  /** Called when the pointer leaves or the finger lifts. */
  readonly onRelease: () => void
  /** Called with a key that turns the card. */
  readonly onKey: (key: TiltKey) => void
}

/**
 * The card and its stage. The stage is an untilted box that is measured against, takes the focus and hears the keys; the
 * card inside it turns by CSS (`perspective` on the stage, `rotateX` and `rotateY` on the card), with a glare that follows
 * the way it faces. A mouse or a pen tilts it by hovering, a finger by dragging (the stage keeps hold of the finger until
 * it lifts), and the arrow keys by steps while the stage has the focus. Less motion asked for leaves the card flat.
 *
 * The specimen draws it in the middle of its panel.
 *
 * @param props - The tilt, whether it is tracked, the motion setting and what to do for a pointer, a release and a key.
 * @returns The stage.
 *
 * @example
 * ```tsx
 * <TiltCard isMotionReduced={false} isTracking={false} onKey={key} onPoint={point} onRelease={release} tilt={{ rotateX: 0, rotateY: 0 }} />
 * ```
 */
export function TiltCard({
  tilt,
  isTracking,
  isMotionReduced,
  onPoint,
  onRelease,
  onKey,
}: TiltCardProps): ReactElement {
  // A finger or a pen on the stage keeps it until it lifts
  const isHeld = useRef(false)
  const glare = glareOf(tilt)

  /**
   * Reports where a pointer is on the stage, in the stage's own pixels.
   *
   * @param event - The pointer event.
   */
  function report(event: PointerEvent<HTMLDivElement>): void {
    const box = event.currentTarget.getBoundingClientRect()
    onPoint({
      type: 'point',
      x: event.clientX - box.left,
      y: event.clientY - box.top,
      width: box.width,
      height: box.height,
      source: event.pointerType === 'touch' ? 'touch' : 'pointer',
    })
  }

  /**
   * Turns the card for a key and keeps the page from scrolling under it.
   *
   * @param event - The keyboard event.
   */
  function handleKey(event: KeyboardEvent<HTMLDivElement>): void {
    // Every other key keeps its own job
    if (!isTiltKey(event.key)) {
      return
    }
    event.preventDefault()
    onKey(event.key)
  }

  return (
    <div
      aria-label="Ferry pass card. Arrow keys turn it, Escape lays it flat."
      className={STAGE_CLASS}
      data-specimen-start=""
      data-tilt-stage=""
      onKeyDown={handleKey}
      onPointerCancel={() => {
        isHeld.current = false
        onRelease()
      }}
      onPointerDown={(event) => {
        // A finger cannot hover, so it holds the stage and drags
        if (!canHover(event.pointerType)) {
          isHeld.current = true
          event.currentTarget.setPointerCapture(event.pointerId)
        }
        report(event)
      }}
      onPointerEnter={(event) => {
        // Only a pointer that can hover tilts the card by arriving
        if (canHover(event.pointerType)) {
          report(event)
        }
      }}
      onPointerLeave={(event) => {
        // A mouse leaving lays the card flat; a held finger keeps it until it lifts
        if (canHover(event.pointerType) && !isHeld.current) {
          onRelease()
        }
      }}
      onPointerMove={(event) => {
        // A pointer that hovers tilts the card as it moves, and a finger only while it is down
        if (canHover(event.pointerType) || isHeld.current) {
          report(event)
        }
      }}
      onPointerUp={(event) => {
        // Lifting a finger lays the card flat; a mouse button coming up leaves the card where the pointer is
        if (!canHover(event.pointerType)) {
          isHeld.current = false
          onRelease()
        }
      }}
      role="group"
      style={{ perspective: `${String(PERSPECTIVE_PX)}px` }}
      tabIndex={0}
    >
      <div
        className={`${CARD_CLASS} ${isTracking ? '' : CARD_EASE_CLASS}`}
        data-tilt-card=""
        style={{
          transform: isMotionReduced ? 'none' : cardTransform(tilt),
        }}
      >
        <div>
          <p className={CARD_EYEBROW_CLASS}>Ferry pass</p>
          <p className={`${CARD_TITLE_CLASS} mt-2`}>Pier 4 to Lantern Bay</p>
          <p className={`${CARD_LINE_CLASS} mt-1`}>Sat 09:40 · Seat 12B</p>
        </div>
        <span aria-hidden="true" className={STRIPES_CLASS} />
        {/* The glare follows the way the card faces; a flat card, and a card that stays flat, has none */}
        {isMotionReduced ? null : (
          <span
            aria-hidden="true"
            className={GLARE_CLASS}
            data-tilt-glare=""
            style={{
              background: `radial-gradient(circle at ${String(glare.x)}% ${String(glare.y)}%, rgba(255, 255, 255, 0.2), transparent 60%)`,
            }}
          />
        )}
      </div>
    </div>
  )
}
