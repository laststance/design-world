import type { ReactElement, ReactNode } from 'react'

import {
  PINNED_CLASS,
  SAMPLE_BUTTON_BASE_CLASS,
  SAMPLE_CARD_CLASS,
  SAMPLE_ROW_CLASS,
  SAMPLE_ROW_END_CLASS,
  SEGMENTS_CLASS,
  SEGMENT_CLASS,
} from './class-names.ts'

/** What {@link SampleButton} draws. */
interface SampleButtonProps {
  /** The pinned look the sample button holds: a key of {@link PINNED_CLASS}. */
  readonly look: keyof typeof PINNED_CLASS
  /** The button's name. */
  readonly children: ReactNode
}

/**
 * A button pinned in one look the pointer or the keyboard gives it, for a state key: the real button's shape, smaller,
 * with the look held on by plain classes. It is a picture, so it holds nothing that takes focus.
 *
 * Both onboarding keys draw it inside their samples.
 *
 * @param props - The pinned look and the button's name.
 * @returns The sample button.
 *
 * @example
 * ```tsx
 * <SampleButton look="hover">Next</SampleButton>
 * ```
 */
export function SampleButton({
  look,
  children,
}: SampleButtonProps): ReactElement {
  return (
    <span className={`${SAMPLE_BUTTON_BASE_CLASS} ${PINNED_CLASS[look]}`}>
      {children}
    </span>
  )
}

/** One button of a {@link SampleCard}: its name and the look it is pinned in. */
interface SampleButtonSpec {
  /** The button's name. */
  readonly name: string
  /** Its pinned look. */
  readonly look: keyof typeof PINNED_CLASS
  /** Whether the button stands at the row's right end, in the group that the live card pushes there. */
  readonly isEnd?: boolean
}

/** What {@link SampleCard} draws. */
interface SampleCardProps {
  /** The id the sample carries as `data-sample`, which the end-to-end specs find it by. */
  readonly id: string
  /** The small count above the heading ("Step 2 of 4"), or `null` for a sample that has none. */
  readonly count: string | null
  /** How many progress segments are filled, out of `total`; `null` for a sample with no segments. */
  readonly reached: number | null
  /** How many progress segments the sample has. */
  readonly total?: number
  /** The sample's heading. */
  readonly title: string
  /** The words under the heading, or `null`. */
  readonly words?: string | null
  /** The sample's buttons, in order. */
  readonly buttons: readonly SampleButtonSpec[]
}

/**
 * A panel held still in one state, for a state key: the count, the progress segments, a heading, a line of words and the
 * buttons the state has, each in its own pinned look. A button marked `isEnd` stands in a group at the row's right end.
 *
 * Both onboarding keys draw their panel samples with it.
 *
 * @param props - The sample's id, count, segments, words and buttons.
 * @returns The sample panel.
 *
 * @example
 * ```tsx
 * <SampleCard buttons={[{ name: 'Next', look: 'primary' }]} count="Step 1 of 4" id="first-step" reached={1} title="Welcome" />
 * ```
 */
export function SampleCard({
  id,
  count,
  reached,
  total = 4,
  title,
  words = null,
  buttons,
}: SampleCardProps): ReactElement {
  return (
    <div className={SAMPLE_CARD_CLASS} data-sample={id}>
      {count === null ? null : (
        <p className="text-xs font-medium text-neutral-300">{count}</p>
      )}
      {reached === null ? null : (
        <div className={SEGMENTS_CLASS}>
          {Array.from({ length: total }, (_, index) => (
            <span
              className={SEGMENT_CLASS}
              data-reached={index < reached ? '' : undefined}
              key={String(index)}
            />
          ))}
        </div>
      )}
      <p className="text-sm font-semibold text-neutral-50">{title}</p>
      {words === null ? null : (
        <p className="text-xs text-neutral-300">{words}</p>
      )}
      <div className={SAMPLE_ROW_CLASS}>
        {buttons
          .filter((button) => button.isEnd !== true)
          .map((button) => (
            <SampleButton key={button.name} look={button.look}>
              {button.name}
            </SampleButton>
          ))}
        {/* Back and Next stand together at the right end of the row, as on the live card */}
        {buttons.some((button) => button.isEnd === true) ? (
          <div className={SAMPLE_ROW_END_CLASS}>
            {buttons
              .filter((button) => button.isEnd === true)
              .map((button) => (
                <SampleButton key={button.name} look={button.look}>
                  {button.name}
                </SampleButton>
              ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}
