import type { ReactElement } from 'react'

import {
  DOT_CLASS,
  DOT_SHAPE_CLASS,
  MANAGER_ACTIONS_CLASS,
  MANAGER_COUNT_CLASS,
  MANAGER_INFO_CLASS,
  MANAGER_ROW_CLASS,
  SAMPLE_COLOR_BUTTON_CLASS,
  SAMPLE_COLOR_PRESSED_CLASS,
  SAMPLE_DANGER_BUTTON_CLASS,
  SAMPLE_FOCUS_RING_CLASS,
  SAMPLE_MANAGER_FIELD_CLASS,
  SAMPLE_QUIET_BUTTON_CLASS,
} from './category-class-names.ts'
import { CATEGORY_COLORS, entriesIn } from './category-model.ts'
import type { CategoryColor } from './category-model.ts'

/** What {@link Dot} draws. */
interface DotProps {
  /** The dot's colour. */
  readonly color: CategoryColor
}

/**
 * A category's dot, for a sample.
 *
 * Every sample of the two category variants draws it.
 *
 * @param props - The colour.
 * @returns The dot.
 *
 * @example
 * ```tsx
 * <Dot color="orange" />
 * ```
 */
export function Dot({ color }: DotProps): ReactElement {
  return <span className={`${DOT_SHAPE_CLASS} ${DOT_CLASS[color]}`} />
}

/** What {@link SampleViewRow} draws. */
interface SampleViewRowProps {
  /** The category's name. */
  readonly name: string
  /** The dot's colour. */
  readonly color: CategoryColor
  /** How many entries the category holds. */
  readonly count: number
  /** Whether the row is the default category's: it has Rename and no Delete. */
  readonly isDefault?: boolean
}

/**
 * A row of the manager in its resting mode, held still: the dot, the name, the count of entries, Rename and, unless the
 * category is the default, Delete. It is the live row's picture, so it takes no focus.
 *
 * The manager sample and the default row's sample draw it.
 *
 * @param props - The category's words and whether it is the default one.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <SampleViewRow color="blue" count={7} isDefault name="General" />
 * ```
 */
export function SampleViewRow({
  name,
  color,
  count,
  isDefault = false,
}: SampleViewRowProps): ReactElement {
  return (
    <div className={MANAGER_ROW_CLASS}>
      <span className={MANAGER_INFO_CLASS}>
        <Dot color={color} />
        <span className="font-medium">{name}</span>
        <span className={MANAGER_COUNT_CLASS}>{entriesIn(count)}</span>
      </span>
      <span className={MANAGER_ACTIONS_CLASS}>
        <span className={SAMPLE_QUIET_BUTTON_CLASS}>Rename</span>
        {isDefault ? null : (
          <span className={SAMPLE_QUIET_BUTTON_CLASS}>Delete</span>
        )}
      </span>
    </div>
  )
}

/**
 * A row being renamed, held still: the field with the name, the five colour buttons with a ring on the one in force, and
 * Save and Cancel, as the live row draws them.
 *
 * The "Row being renamed" sample draws it.
 *
 * @returns The row.
 *
 * @example
 * ```tsx
 * <SampleRenameRow />
 * ```
 */
export function SampleRenameRow(): ReactElement {
  return (
    <div className={MANAGER_ROW_CLASS}>
      <span className={`${SAMPLE_MANAGER_FIELD_CLASS} w-full flex-none`}>
        Studio
      </span>
      <div className="flex items-center gap-6">
        {CATEGORY_COLORS.map((color) => (
          <span
            className={`${SAMPLE_COLOR_BUTTON_CLASS} ${DOT_CLASS[color]} ${color === 'orange' ? SAMPLE_COLOR_PRESSED_CLASS : ''}`}
            key={color}
          />
        ))}
      </div>
      <span className={MANAGER_ACTIONS_CLASS}>
        <span className={SAMPLE_QUIET_BUTTON_CLASS}>Save</span>
        <span className={SAMPLE_QUIET_BUTTON_CLASS}>Cancel</span>
      </span>
    </div>
  )
}

/**
 * A row asking before it deletes, held still: what survives, Cancel with the focus ring on it and the Delete that names
 * the category, as the live row draws them.
 *
 * The "Delete asks first" sample draws it.
 *
 * @returns The row.
 *
 * @example
 * ```tsx
 * <SampleDeleteRow />
 * ```
 */
export function SampleDeleteRow(): ReactElement {
  return (
    <div className={MANAGER_ROW_CLASS}>
      <p className="basis-full text-sm">
        <strong>Studio</strong> will be removed. Your entries stay: they move to{' '}
        <strong>General</strong>.
      </p>
      <span
        className={`${SAMPLE_QUIET_BUTTON_CLASS} ${SAMPLE_FOCUS_RING_CLASS}`}
      >
        Cancel
      </span>
      <span className={SAMPLE_DANGER_BUTTON_CLASS}>Delete Studio</span>
    </div>
  )
}

/**
 * The manager held open, small: its title, the field with Add, a row for each of two categories and Done, drawn with the
 * classes of the live dialog.
 *
 * The "Manager open" sample draws it.
 *
 * @returns The picture of the dialog.
 *
 * @example
 * ```tsx
 * <SampleManager />
 * ```
 */
export function SampleManager(): ReactElement {
  return (
    <div className="flex w-full flex-col gap-4 rounded-xl border border-white/10 bg-neutral-900 p-5 text-neutral-100">
      <p className="text-lg font-semibold text-neutral-50">Manage categories</p>
      <div className="flex gap-2">
        <span className={`${SAMPLE_MANAGER_FIELD_CLASS} text-neutral-400`}>
          New category
        </span>
        <span className={SAMPLE_QUIET_BUTTON_CLASS}>Add</span>
      </div>
      <div>
        <SampleViewRow color="blue" count={7} isDefault name="General" />
        <SampleViewRow color="orange" count={3} name="Studio" />
      </div>
      <span className={`${SAMPLE_QUIET_BUTTON_CLASS} self-end`}>Done</span>
    </div>
  )
}
