import { useEffect, useRef } from 'react'
import type { ReactElement } from 'react'

import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import { badgeOf, statusWords } from './badge-model.ts'
import type { BadgeId, BadgeProgress, BadgeStatus } from './badge-model.ts'
import { BadgeGlyph } from './BadgeGlyph.tsx'
import {
  BADGE_CARD_BASE_CLASS,
  BADGE_CARD_CLASS,
  BADGE_GLYPH_CLASS,
  NEW_TAG_CLASS,
  PROGRESS_ACTIVE_CLASS,
  PROGRESS_DONE_CLASS,
  PROGRESS_FILL_CLASS,
  PROGRESS_TRACK_CLASS,
  SHINE_CLASS,
  STATUS_PILL_BASE_CLASS,
  STATUS_PILL_CLASS,
} from './class-names.ts'

/** How long the shine takes to cross a badge that has just been unlocked, in milliseconds. */
const SHINE_MS = 900

/** What {@link BadgeCard} draws. */
interface BadgeCardProps {
  /** The badge to draw. */
  readonly id: BadgeId
  /** How the badge looks now. */
  readonly status: BadgeStatus
  /** How far along it is. */
  readonly progress: BadgeProgress
}

/**
 * Works out the words a badge shows for its name and its goal. A hidden badge that is still locked shows neither,
 * since the surprise is the point; once it is earned it shows its own.
 *
 * @param id - The badge.
 * @param status - How the badge looks now.
 * @returns The name, and a line under it: the goal while locked, the reason once earned.
 *
 * @example
 * ```ts
 * wordsOf('full-set', 'hidden') // => { name: 'Hidden badge', line: 'Keep logging to find it.' }
 * ```
 */
function wordsOf(
  id: BadgeId,
  status: BadgeStatus,
): { readonly name: string; readonly line: string } {
  const badge = badgeOf(id)
  // A hidden badge keeps its name and goal back until it is earned
  if (status === 'hidden') {
    return { name: 'Hidden badge', line: 'Keep logging to find it.' }
  }
  const isEarned = status === 'unlocked' || status === 'just-unlocked'
  return { name: badge.name, line: isEarned ? badge.earnedBy : badge.goal }
}

/** What {@link BadgeFace} draws: a card's props, and whether the face is the narrow one of a sample. */
interface BadgeFaceProps extends BadgeCardProps {
  /** Whether to leave out the line under the name, as the narrow samples of the state key do. */
  readonly isCompact?: boolean
}

/**
 * One badge's face: its picture, name, the line under the name, the status in words and, where there is progress to
 * show, a bar. The live card and every sample of the state key draw this same face, so the key shows the real look.
 *
 * @param props - The badge, its status and its progress.
 * @returns The face's elements, to stand inside a card.
 *
 * @example
 * ```tsx
 * <BadgeFace id="three-walks" progress={{ current: 1, target: 3 }} status="in-progress" />
 * ```
 */
export function BadgeFace({
  id,
  status,
  progress,
  isCompact = false,
}: BadgeFaceProps): ReactElement {
  const badge = badgeOf(id)
  const { name, line } = wordsOf(id, status)
  const isEarned = status === 'unlocked' || status === 'just-unlocked'
  const isLocked = !isEarned
  const percent = Math.round((progress.current / progress.target) * 100)
  return (
    <>
      <span className={BADGE_GLYPH_CLASS[status]}>
        <BadgeGlyph
          glyph={status === 'hidden' ? 'mystery' : badge.glyph}
          isLockShown={isLocked}
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-neutral-50">{name}</span>
          {/* The tag names the newest unlock in words */}
          {status === 'just-unlocked' ? (
            <span className={NEW_TAG_CLASS}>New</span>
          ) : null}
        </span>
        {/* A sample of the state key is narrow, so it leaves the goal line to the card */}
        {isCompact ? null : (
          <span className="text-sm text-neutral-300">{line}</span>
        )}
        <span
          className={`${STATUS_PILL_BASE_CLASS} ${STATUS_PILL_CLASS[status]} ${isCompact ? 'text-[11px] whitespace-nowrap' : 'text-xs'}`}
        >
          {statusWords(status, progress)}
        </span>
        {/* A hidden badge has no bar: its progress is part of the surprise */}
        {status === 'hidden' ? null : (
          <span
            aria-label={`${name} progress`}
            aria-valuemax={progress.target}
            aria-valuemin={0}
            aria-valuenow={progress.current}
            aria-valuetext={`${String(progress.current)} of ${String(progress.target)}`}
            className={PROGRESS_TRACK_CLASS}
            role="progressbar"
          >
            <span
              className={`block ${PROGRESS_FILL_CLASS} ${isEarned ? PROGRESS_DONE_CLASS : PROGRESS_ACTIVE_CLASS}`}
              style={{ translate: `${String(percent - 100)}% 0` }}
            />
          </span>
        )}
      </span>
    </>
  )
}

/**
 * One badge of the grid: a list item with the badge's face. When the badge has just been unlocked and the person
 * allows motion, a band of light crosses it once; with less motion asked for, the "New" tag and the ring say the same.
 *
 * The specimen draws one for each badge.
 *
 * @param props - The badge, its status and its progress.
 * @returns The list item.
 *
 * @example
 * ```tsx
 * <BadgeCard id="three-walks" progress={{ current: 3, target: 3 }} status="just-unlocked" />
 * ```
 */
export function BadgeCard({
  id,
  status,
  progress,
}: BadgeCardProps): ReactElement {
  const isMotionReduced = useReducedMotion()
  const shineRef = useRef<HTMLSpanElement>(null)

  // The shine plays once when the badge becomes new, and never when motion is reduced
  useEffect(() => {
    const shine = shineRef.current
    // The shine plays only for a new badge, with motion allowed, on an element that can animate
    if (
      status !== 'just-unlocked' ||
      isMotionReduced ||
      shine === null ||
      typeof shine.animate !== 'function'
    ) {
      return
    }
    const run = shine.animate(
      [
        { transform: 'translateX(0)', opacity: 1 },
        { transform: 'translateX(480%)', opacity: 1 },
      ],
      { duration: SHINE_MS, easing: 'ease-out' },
    )
    // A badge that changes status mid-shine ends the band at once
    return (): void => {
      run.cancel()
    }
  }, [status, isMotionReduced])

  return (
    <li
      className={`${BADGE_CARD_BASE_CLASS} ${BADGE_CARD_CLASS[status]}`}
      data-badge={id}
      data-status={status}
    >
      <BadgeFace id={id} progress={progress} status={status} />
      <span aria-hidden="true" className={SHINE_CLASS} ref={shineRef} />
    </li>
  )
}
