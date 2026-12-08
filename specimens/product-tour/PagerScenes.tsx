import type { ReactElement } from 'react'

import { SCENE_COLUMN_CLASS } from './pager-class-names.ts'
import type { SceneId } from './pager-model.ts'

/** The five columns of a drawn week, each a strip. */
const WEEK_DAYS: readonly string[] = ['one', 'two', 'three', 'four', 'five']

/** The three rows of a drawn list of people. */
const GUEST_ROWS: readonly string[] = ['first', 'second', 'third']

/**
 * The drawn week that two of the pictures stand on: five white strips with a small bar at the top of each. The picture
 * that teaches dragging marks a block of hours on the third strip.
 *
 * {@link PagerScene} draws it.
 *
 * @param props - Whether a block of free hours is marked.
 * @returns The week.
 *
 * @example
 * ```tsx
 * <Week isMarked />
 * ```
 */
function Week({ isMarked }: { readonly isMarked: boolean }): ReactElement {
  return (
    <div className="grid h-full grid-cols-5 gap-2 p-3">
      {WEEK_DAYS.map((day) => (
        <div className={SCENE_COLUMN_CLASS} key={day}>
          <span className="absolute inset-x-1.5 top-2 h-1.5 rounded-full bg-neutral-300" />
          {isMarked && day === 'three' ? (
            <span className="absolute inset-x-1 top-1/3 bottom-1/4 rounded-[2px] bg-indigo-500/80" />
          ) : null}
        </div>
      ))}
    </div>
  )
}

/**
 * Draws one picture of the tour, in CSS: no words and no outside image. Each shows the idea of its step: a block of
 * hours dragged out on a week, a small card that names a slot, and a list of people with a button to share. The picture
 * is hidden from assistive technology, because the caption under it says the same in words.
 *
 * {@link PagerTour} draws the one of the step on screen, and the state key draws small ones.
 *
 * @param props - Which picture.
 * @returns The picture, which fills its frame.
 *
 * @example
 * ```tsx
 * <PagerScene scene="hours" />
 * ```
 */
export function PagerScene({
  scene,
}: {
  readonly scene: SceneId
}): ReactElement {
  // The first picture is the week with a block of hours dragged out
  if (scene === 'hours') {
    return (
      <div aria-hidden="true" className="h-full">
        <Week isMarked />
      </div>
    )
  }
  // The second is the week with a small card over it, which names the slot
  if (scene === 'name') {
    return (
      <div aria-hidden="true" className="relative h-full">
        <Week isMarked={false} />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex w-2/5 flex-col gap-2 rounded-md bg-white p-3 shadow-lg">
            <span className="h-2 w-3/4 rounded-full bg-neutral-400" />
            <span className="h-4 rounded bg-neutral-200" />
            <span className="ml-auto h-4 w-1/3 rounded-full bg-indigo-500" />
          </div>
        </div>
      </div>
    )
  }
  // The third is a list of people and the button that shares the plan with them
  return (
    <div aria-hidden="true" className="flex h-full flex-col gap-2 p-3">
      {GUEST_ROWS.map((row) => (
        <div
          className="flex items-center gap-2 rounded-md bg-white p-2"
          key={row}
        >
          <span className="size-5 shrink-0 rounded-full bg-neutral-300" />
          <span className="h-2 flex-1 rounded-full bg-neutral-200" />
        </div>
      ))}
      <span className="mt-auto ml-auto h-6 w-20 rounded-full bg-indigo-500" />
    </div>
  )
}
