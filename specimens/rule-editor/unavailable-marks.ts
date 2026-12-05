/** The attributes that make a button look and read as unavailable while it stays focusable and still takes a press. */
interface UnavailableMarks {
  /** Tells assistive technology the button is dimmed. */
  readonly 'aria-disabled': boolean
  /** The attribute the dimmed look is written on. */
  readonly 'data-disabled': '' | undefined
}

/**
 * Marks an add button as unavailable without disabling it. A disabled button takes no focus and no press, so a keyboard
 * reader who reached it would be told nothing; this one keeps its place in the Tab order and a press on it makes the
 * editor say, in the live region, why nothing was added.
 *
 * The add buttons of the rows and of the groups spread it while the rule is full or a group would stand too deep.
 *
 * @param isUnavailable - Whether the button is unavailable.
 * @returns The attributes to spread on the button.
 *
 * @example
 * ```tsx
 * <Button {...unavailableMarks(!canAddRule)}>Add</Button>
 * ```
 */
export function unavailableMarks(isUnavailable: boolean): UnavailableMarks {
  return {
    'aria-disabled': isUnavailable,
    'data-disabled': isUnavailable ? '' : undefined,
  }
}
