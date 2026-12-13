/**
 * The data and the rules of the accordion specimen: a made-up help list with four headers, how many panels may stand
 * open at once, and the words the specimen's report says about what is open. It holds no React, so that a test reads
 * it without a screen.
 */

/** How many panels may stand open at once: `one` closes the open panel when another opens, `several` leaves them. */
export type AccordionMode = 'one' | 'several'

/** One section of the help list: its value, the words on its header, its panel's words and whether it can be used. */
interface HelpSection {
  /** The section's value, which the accordion keeps in its list of open panels. */
  readonly value: string
  /** The words on the header button. */
  readonly title: string
  /** The words in the panel. */
  readonly body: string
  /** Whether the header is switched off. */
  readonly isDisabled: boolean
}

/** The four sections of the made-up help list. The last one is switched off, so that the key can show a disabled header. */
export const HELP_SECTIONS: readonly HelpSection[] = [
  {
    value: 'delivery',
    title: 'Delivery times',
    body: 'Parcels leave the workshop on weekdays. Allow two days for packing and up to five for the courier.',
    isDisabled: false,
  },
  {
    value: 'returns',
    title: 'Returns',
    body: 'An unused item can come back within thirty days. Print the label from your order page and drop the parcel at any collection point.',
    isDisabled: false,
  },
  {
    value: 'sizing',
    title: 'Sizing guide',
    body: 'Measure the chest over a thin shirt and compare it with the table on the product page. Between two sizes, take the larger.',
    isDisabled: false,
  },
  {
    value: 'wrapping',
    title: 'Gift wrapping',
    body: 'Gift wrapping is not offered this month.',
    isDisabled: true,
  },
]

/** The sections that stand open when the specimen starts. */
export const STARTING_OPEN: readonly string[] = ['delivery']

/** One line of the report: a header and the value its button gives to `aria-expanded`, or the word that says it is off. */
interface HeaderReport {
  /** The header's words. */
  readonly title: string
  /** `true` or `false` for a header that works, `disabled` for one that is switched off. */
  readonly expandedValue: 'true' | 'false' | 'disabled'
}

/**
 * Says what a header's button tells assistive technology, for the report under the list.
 *
 * The specimen calls it once for each header every time the open panels change.
 *
 * @param section - The section.
 * @param openValues - The values of the panels that stand open.
 * @returns The header's title and the value of its `aria-expanded`, or `disabled` when the header is switched off.
 *
 * @example
 * ```ts
 * headerReportOf(HELP_SECTIONS[0], ['delivery']) // => { title: 'Delivery times', expandedValue: 'true' }
 * ```
 */
export function headerReportOf(
  section: HelpSection,
  openValues: readonly string[],
): HeaderReport {
  // A header that is switched off takes no press, so it reports no state
  if (section.isDisabled) {
    return { title: section.title, expandedValue: 'disabled' }
  }
  return {
    title: section.title,
    expandedValue: openValues.includes(section.value) ? 'true' : 'false',
  }
}

/**
 * Chooses which panels stay open when the reader switches between one and several at once.
 *
 * Switching to `one` keeps the first open panel and closes the others, as a list that allows one panel does when another
 * opens; switching to `several` keeps every open panel.
 *
 * @param openValues - The values of the panels that stand open.
 * @param mode - The mode the reader switched to.
 * @returns The values that stay open.
 *
 * @example
 * ```ts
 * openValuesAfterSwitch(['delivery', 'returns'], 'one') // => ['delivery']
 * openValuesAfterSwitch(['delivery', 'returns'], 'several') // => ['delivery', 'returns']
 * ```
 */
export function openValuesAfterSwitch(
  openValues: readonly string[],
  mode: AccordionMode,
): string[] {
  // Several at once keep every panel as it is
  if (mode === 'several') {
    return [...openValues]
  }
  return openValues.slice(0, 1)
}

/**
 * Says in one sentence what stands open, for the line under the heading.
 *
 * @param openValues - The values of the panels that stand open.
 * @returns A sentence that names each open section by its title, or says that every panel is closed.
 *
 * @example
 * ```ts
 * summaryOf(['delivery', 'returns']) // => 'Open now: Delivery times, Returns.'
 * summaryOf([]) // => 'Every panel is closed.'
 * ```
 */
export function summaryOf(openValues: readonly string[]): string {
  const titles = HELP_SECTIONS.filter((section) =>
    openValues.includes(section.value),
  ).map((section) => section.title)
  // A list with nothing open says so instead of an empty "Open now"
  if (titles.length === 0) {
    return 'Every panel is closed.'
  }
  return `Open now: ${titles.join(', ')}.`
}

/**
 * Says which open panels a press on a header folds above it: one at a time, a press that opens a closed header closes
 * the open panel, and where that panel stands above the header the header would rise by its height. The specimen holds
 * the room of each one until the pointer is done with the list (`v1-wd-21`), so that the pressed header stays where it
 * stood even at the page's start, where no scroll can take the fold back.
 *
 * The specimen calls it from each header's press, before the accordion changes its open panels.
 *
 * @param openValues - The values of the panels that stand open.
 * @param mode - How many panels may stand open at once.
 * @param pressedValue - The value of the pressed header's section.
 * @returns The values of the open sections above the pressed header that its press closes, none for a press that folds
 * nothing above it.
 *
 * @example
 * ```ts
 * foldedAbove(['delivery'], 'one', 'returns') // => ['delivery']
 * foldedAbove(['delivery'], 'several', 'returns') // => []
 * foldedAbove(['returns'], 'one', 'delivery') // => []
 * ```
 */
export function foldedAbove(
  openValues: readonly string[],
  mode: AccordionMode,
  pressedValue: string,
): string[] {
  const index = HELP_SECTIONS.findIndex(
    (section) => section.value === pressedValue,
  )
  const pressed = HELP_SECTIONS[index]
  // Several at once fold nothing, and neither does a header that is open already or switched off
  if (
    mode === 'several' ||
    pressed === undefined ||
    pressed.isDisabled ||
    openValues.includes(pressedValue)
  ) {
    return []
  }
  return HELP_SECTIONS.slice(0, index)
    .map((section) => section.value)
    .filter((value) => openValues.includes(value))
}
