import { useId } from 'react'
import type { ReactElement } from 'react'

import {
  COUNTER_ITEM_CLASS,
  COUNTER_LIST_CLASS,
  COUNTER_NAME_CLASS,
  COUNTER_NUMBER_CLASS,
  COUNTER_PANEL_CLASS,
} from './class-names.ts'
import { onScreenNow, screenPosition } from './cognitive-load-model.ts'
import type { Run } from './cognitive-load-model.ts'
import type { ScreenCounts } from './parcel-desk.ts'

/** What {@link OnScreenNow} draws. */
interface OnScreenNowProps {
  /** The run: its screen and its answers decide the counts. */
  readonly run: Run
}

/** The four counts, by the key of {@link ScreenCounts} and the name the panel gives each. */
const COUNT_NAMES: readonly {
  readonly key: keyof ScreenCounts
  readonly name: string
}[] = [
  { key: 'fields', name: 'Fields' },
  { key: 'choices', name: 'Choices' },
  { key: 'words', name: 'Words' },
  { key: 'requirementsNeeded', name: 'Task requirements to answer here' },
]

/**
 * The "On screen now" panel: what the screen the reader looks at holds, counted. It shows the questions, the choices and
 * the words, and how many of the task's four requirements need an answer on this screen. It is no score and it is not
 * announced: it changes with every screen, and a live region would read it out each time.
 *
 * The working view draws it under the task card, in both versions.
 *
 * @param props - The run.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <OnScreenNow run={run} />
 * ```
 */
export function OnScreenNow({ run }: OnScreenNowProps): ReactElement {
  const headingId = useId()
  const counts = onScreenNow(run)
  return (
    <section
      aria-labelledby={headingId}
      className={COUNTER_PANEL_CLASS}
      data-load-counter=""
    >
      <h2 className="text-sm font-semibold text-neutral-50" id={headingId}>
        On screen now
      </h2>
      <p className="mt-1 text-xs text-neutral-300">{screenPosition(run)}</p>
      <dl className={COUNTER_LIST_CLASS}>
        {COUNT_NAMES.map((count) => (
          <div className={COUNTER_ITEM_CLASS} key={count.key}>
            <dt className={COUNTER_NAME_CLASS}>{count.name}</dt>
            <dd className={COUNTER_NUMBER_CLASS} data-load-count={count.key}>
              {counts[count.key]}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
