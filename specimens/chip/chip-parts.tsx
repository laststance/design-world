import type { MouseEvent, ReactElement, ReactNode } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'

import {
  ACTION_CHIP_CLASS,
  FILTER_CHIP_CLASS,
  FILTER_RING_CLASS,
  INPUT_CHIP_CLASS,
  REMOVE_BUTTON_CLASS,
} from './class-names.ts'

/** What {@link FilterChip} needs. */
interface FilterChipProps {
  /** The words of the chip. */
  readonly label: string
  /** Whether the chip is selected: it fills and shows a check mark, and says `aria-pressed`. */
  readonly isSelected: boolean
  /** Called when the chip is pressed. */
  readonly onPress: () => void
  /** Whether the chip is where the stage puts the reader's focus when it lets them in. */
  readonly isStart?: boolean
}

/**
 * A filter chip: a toggle button that narrows a list. A selected chip shows a check mark besides its fill, so that the
 * state is never only a colour, and it says `aria-pressed` so that a screen reader says "pressed".
 *
 * The specimen draws one for each filter.
 *
 * @param props - The words, whether it is selected, the handler and whether it is the start control.
 * @returns The chip.
 *
 * @example
 * ```tsx
 * <FilterChip isSelected label="Spicy" onPress={toggleSpicy} />
 * ```
 */
export function FilterChip({
  label,
  isSelected,
  onPress,
  isStart = false,
}: FilterChipProps): ReactElement {
  return (
    <button
      aria-pressed={isSelected}
      className={FILTER_CHIP_CLASS}
      data-specimen-start={isStart ? '' : undefined}
      onClick={onPress}
      type="button"
    >
      {isSelected ? (
        <CheckIcon className="size-3.5 shrink-0" />
      ) : (
        <span aria-hidden="true" className={FILTER_RING_CLASS} />
      )}
      {label}
    </button>
  )
}

/** What {@link ActionChip} needs. */
interface ActionChipProps {
  /** The words of the chip. */
  readonly children: ReactNode
  /** The name a screen reader hears, where the words alone would be unclear ("Add Basil"); the words when none. */
  readonly label?: string
  /** Whether the chip is off: dim, with a dashed edge, and out of the Tab order. */
  readonly isDisabled?: boolean
  /** Called when the chip is pressed, with the press, so that a chip that its press takes away can hand the focus on. */
  readonly onPress: (event: MouseEvent<HTMLButtonElement>) => void
}

/**
 * A chip that does one thing when it is pressed: a suggestion that adds a value, or an assist that starts a small task.
 * It is outlined and never fills, so that it does not read as a filter that is on.
 *
 * @param props - The words, the name, whether it is off and the handler.
 * @returns The chip.
 *
 * @example
 * ```tsx
 * <ActionChip label="Add Basil" onPress={addBasil}>Basil</ActionChip>
 * ```
 */
export function ActionChip({
  children,
  label,
  isDisabled = false,
  onPress,
}: ActionChipProps): ReactElement {
  return (
    <button
      aria-label={label}
      className={ACTION_CHIP_CLASS}
      disabled={isDisabled}
      onClick={onPress}
      type="button"
    >
      {children}
    </button>
  )
}

/** What {@link InputChip} needs. */
interface InputChipProps {
  /** The value the chip holds. */
  readonly name: string
  /** Called when the remove button is pressed, with the press event so a pointer removal can keep the chip's room. */
  readonly onRemove: (event: MouseEvent<HTMLButtonElement>) => void
}

/**
 * An input chip: a value the reader has entered, with a button that takes it out. The chip itself is no target; the
 * button is named after the value ("Remove Garlic"), and its target is 44 px square by a stretched `::after`.
 *
 * The specimen draws one for each ingredient.
 *
 * @param props - The value and the handler.
 * @returns The chip, as a list item.
 *
 * @example
 * ```tsx
 * <InputChip name="Garlic" onRemove={removeGarlic} />
 * ```
 */
export function InputChip({ name, onRemove }: InputChipProps): ReactElement {
  return (
    <li className={INPUT_CHIP_CLASS}>
      {name}
      <button
        aria-label={`Remove ${name}`}
        className={REMOVE_BUTTON_CLASS}
        onClick={onRemove}
        type="button"
      >
        <svg
          aria-hidden="true"
          className="size-3"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="2.5"
          viewBox="0 0 24 24"
        >
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </li>
  )
}
