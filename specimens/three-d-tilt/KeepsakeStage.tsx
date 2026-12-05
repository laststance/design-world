import type { ReactElement } from 'react'

import {
  KEEPSAKE_ART_CLASS,
  KEEPSAKE_CLOUD_CLASS,
  KEEPSAKE_FOLLOW_CLASS,
  KEEPSAKE_FOOT_CLASS,
  KEEPSAKE_GLARE_CLASS,
  KEEPSAKE_MARK_CLASS,
  KEEPSAKE_MOON_CLASS,
  KEEPSAKE_PLATE_CLASS,
  KEEPSAKE_SETTLE_CLASS,
  KEEPSAKE_SHADOW_CLASS,
  KEEPSAKE_STAGE_CLASS,
  KEEPSAKE_TOP_CLASS,
} from './keepsake-class-names.ts'
import { shadowTransform } from './keepsake-model.ts'
import { FLAT, PERSPECTIVE_PX, cardTransform, glareOf } from './tilt-model.ts'
import type { Tilt, TiltAction, TiltKey } from './tilt-model.ts'
import { useTiltHandlers } from './use-tilt-handlers.ts'

/** What {@link KeepsakeStage} draws. */
interface KeepsakeStageProps {
  /** How far the card is turned. */
  readonly tilt: Tilt
  /** Whether the card is on its way back to flat: it then settles over half a second and not with the short lag. */
  readonly isSettling: boolean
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
 * The keepsake card and its stage. The stage is an untilted box that is measured against, takes the focus and hears the
 * keys; the plate inside it leans as one rigid piece under the stage's perspective, and the shadow under it slides the
 * other way. Let go, and both settle flat over half a second. The picture on the plate is drawn with gradients.
 *
 * The keepsake specimen draws it on its table, beside a form that stays still.
 *
 * @param props - The tilt, whether the card is settling, the motion setting and what to do for a pointer, a release and a key.
 * @returns The stage.
 *
 * @example
 * ```tsx
 * <KeepsakeStage isMotionReduced={false} isSettling={false} onKey={key} onPoint={point} onRelease={release} tilt={{ rotateX: 0, rotateY: 0 }} />
 * ```
 */
export function KeepsakeStage({
  tilt,
  isSettling,
  isMotionReduced,
  onPoint,
  onRelease,
  onKey,
}: KeepsakeStageProps): ReactElement {
  const handlers = useTiltHandlers({ onPoint, onRelease, onKey })
  const glare = glareOf(tilt)
  const easing = isSettling ? KEEPSAKE_SETTLE_CLASS : KEEPSAKE_FOLLOW_CLASS
  // Less motion asked for: the card and its shadow stay where they lie flat
  const shownTilt = isMotionReduced ? FLAT : tilt

  return (
    <div
      aria-label="Invitation card. Arrow keys lean it, Escape lays it flat."
      className={KEEPSAKE_STAGE_CLASS}
      data-specimen-start=""
      data-tilt-stage=""
      {...handlers}
      role="group"
      style={{ perspective: `${String(PERSPECTIVE_PX)}px` }}
      tabIndex={0}
    >
      <span
        aria-hidden="true"
        className={`${KEEPSAKE_SHADOW_CLASS} ${easing}`}
        data-tilt-shadow=""
        style={{ transform: shadowTransform(shownTilt) }}
      />
      <div
        className={`${KEEPSAKE_PLATE_CLASS} ${easing}`}
        data-tilt-card=""
        style={{
          transform: isMotionReduced ? 'none' : cardTransform(shownTilt),
        }}
      >
        <div className={KEEPSAKE_TOP_CLASS}>
          <span aria-hidden="true" className={KEEPSAKE_MARK_CLASS} />
          <svg
            aria-hidden="true"
            className="size-5 text-neutral-200"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path d="M5 19a14 14 0 0 1 14-14M5 13a8 8 0 0 1 8-8M5 7.5a3 3 0 0 1 3-3" />
          </svg>
        </div>
        <span aria-hidden="true" className={KEEPSAKE_ART_CLASS}>
          <span className={KEEPSAKE_MOON_CLASS} />
          <span
            className={`${KEEPSAKE_CLOUD_CLASS} -bottom-8 -left-6 h-24 w-[70%]`}
          />
          <span
            className={`${KEEPSAKE_CLOUD_CLASS} -right-8 -bottom-10 h-28 w-[75%]`}
          />
        </span>
        <p className={KEEPSAKE_FOOT_CLASS}>
          <span className="text-neutral-50">Lantern night</span>
          <span className="text-neutral-300">#KP7Q</span>
        </p>
        {/* The glare follows the way the plate faces; a flat plate, and one that stays flat, has none */}
        {isMotionReduced ? null : (
          <span
            aria-hidden="true"
            className={KEEPSAKE_GLARE_CLASS}
            data-tilt-glare=""
            style={{
              background: `radial-gradient(circle at ${String(glare.x)}% ${String(glare.y)}%, rgba(255, 255, 255, 0.16), transparent 60%)`,
            }}
          />
        )}
      </div>
    </div>
  )
}
