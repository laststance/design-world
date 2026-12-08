import type { Page } from '@playwright/test'

/**
 * The every-page read of chip width and place stability (`DESIGN.md`, "Sizes, states and words in a specimen": "A
 * choice changes no chip's width or place"; issue #403). Each visible choice of a parent is chosen in turn and every
 * still-visible sibling of the same parent is measured again: a dot, tick or heavier weight that appears only when
 * chosen widens the chip and pushes its neighbours across the row.
 *
 * Like `tests/site/specimen-fit.ts`, every helper below is a small function declaration with no external closure, and
 * {@link readChipShiftsReportIn} sends their sources to the page and calls {@link readChipShiftsReport} there.
 */

/** One measured choice in its parent's coordinate space, rounded to a tenth of a pixel. */
interface ChoiceBox {
  readonly visible: boolean
  readonly width: number
  readonly left: number
  readonly top: number
  readonly label: string
}

/** A parent and the enabled, visible choices that sit directly inside it. */
interface ChoiceGroup {
  readonly parent: Element
  readonly members: Element[]
}

/**
 * Names an element by its tag and up to three classes.
 *
 * @param element - The element to name.
 * @returns For example `div.row`.
 */
function tagNameOf(element: Element): string {
  return [element.localName, ...Array.from(element.classList).slice(0, 3)].join(
    '.',
  )
}

/**
 * Says whether a choice is drawn to a reader and outside any inert or decorative picture.
 *
 * @param element - A choice element.
 * @returns Whether the reader sees and can press it.
 */
function isShownChoice(element: Element): boolean {
  return (
    element.isConnected &&
    element.closest('svg, [inert], [aria-hidden="true"]') === null &&
    element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
    element.getBoundingClientRect().width > 0
  )
}

/**
 * Says whether a choice or its wrapped input is disabled.
 *
 * @param element - A choice element.
 * @returns Whether it cannot be chosen.
 */
function isDisabledChoice(element: Element): boolean {
  // Native or ARIA disabled on the choice itself
  if (element.matches(':disabled, [aria-disabled="true"]')) {
    return true
  }
  const input = element.matches('label') ? element.querySelector('input') : null
  return input instanceof HTMLInputElement && input.disabled
}

/**
 * Says whether a choice and its direct parent are eligible for chip-shift measurement.
 *
 * @param choice - The choice element.
 * @param parent - Its direct parent element.
 * @returns Whether this choice is visible, enabled and not opted out.
 */
function isCheckableChoice(choice: Element, parent: Element | null): boolean {
  // Opted-out containers or detached choices are skipped
  if (
    parent === null ||
    parent.hasAttribute('data-width-changes') ||
    choice.hasAttribute('data-width-changes')
  ) {
    return false
  }
  return isShownChoice(choice) && !isDisabledChoice(choice)
}

/**
 * Groups every shown, enabled choice on the page by its direct parent, leaving out choices or parents that declare
 * `data-width-changes` (a specimen whose subject is a control changing width).
 *
 * @returns One group per parent that holds at least one choice.
 */
function choiceGroups(): ChoiceGroup[] {
  const selector =
    'label:has(> input[type="radio"], > input[type="checkbox"]), [role="radio"], [role="tab"], [aria-pressed]'
  const byParent = new Map<Element, Element[]>()
  // Each choice joins the group of its direct parent
  for (const choice of document.body.querySelectorAll(selector)) {
    const parent = choice.parentElement
    // Skip hidden, disabled or opted-out choices
    if (parent !== null && isCheckableChoice(choice, parent)) {
      byParent.set(parent, [...(byParent.get(parent) ?? []), choice])
    }
  }
  return Array.from(byParent, ([parent, members]) => ({ parent, members }))
}

/**
 * Snapshots every choice of a group relative to its parent's top-left corner, so changes in a demonstration below or
 * above the row never count as a shift inside the row.
 *
 * @param parent - The parent container.
 * @param members - The choices inside it.
 * @returns One box per member, in DOM order.
 */
function snapshotGroup(
  parent: Element,
  members: readonly Element[],
): ChoiceBox[] {
  const origin = parent.getBoundingClientRect()
  return members.map((member) => {
    const box = member.getBoundingClientRect()
    const visible = isShownChoice(member)
    const label = (member.textContent ?? '')
      .replaceAll(/\s+/gu, ' ')
      .trim()
      .slice(0, 24)
    return {
      visible,
      width: Math.round(box.width * 10) / 10,
      left: Math.round((box.left - origin.left) * 10) / 10,
      top: Math.round((box.top - origin.top) * 10) / 10,
      label,
    }
  })
}

/**
 * Says whether a box changed width or position by more than half a pixel.
 *
 * @param prev - Box before clicking a choice.
 * @param next - Box after clicking a choice.
 * @returns Whether width, left or top moved beyond subpixel rounding.
 */
function hasBoxShifted(prev: ChoiceBox, next: ChoiceBox): boolean {
  return (
    Math.abs(next.width - prev.width) > 0.5 ||
    Math.abs(next.left - prev.left) > 0.5 ||
    Math.abs(next.top - prev.top) > 0.5
  )
}

/**
 * Formats one sibling's shift line when it stayed visible and moved beyond half a pixel.
 *
 * @param prev - Box before clicking a choice.
 * @param next - Box after clicking a choice.
 * @returns Shift description, or `null` when it stayed still or disappeared.
 */
function diffOfPair(
  prev: ChoiceBox | undefined,
  next: ChoiceBox | undefined,
): string | null {
  // Only siblings visible before and after count as a layout shift
  if (
    prev === undefined ||
    next === undefined ||
    !prev.visible ||
    !next.visible
  ) {
    return null
  }
  return hasBoxShifted(prev, next)
    ? `"${prev.label}" (${String(prev.width)}px at ${String(prev.left)},${String(prev.top)} -> ${String(next.width)}px at ${String(next.left)},${String(next.top)})`
    : null
}

/**
 * Lists the siblings whose width or position relative to their parent changed by more than half a pixel while staying
 * visible.
 *
 * @param before - Boxes before clicking a choice.
 * @param after - Boxes after clicking a choice.
 * @returns Short descriptions of every sibling that changed width or moved.
 */
function groupDiffs(
  before: readonly ChoiceBox[],
  after: readonly ChoiceBox[],
): string[] {
  const diffs: string[] = []
  // Compare each sibling that remained visible across the choice
  for (let index = 0; index < before.length; index += 1) {
    const diff = diffOfPair(before[index], after[index])
    // Collect any sibling whose box moved
    if (diff !== null) {
      diffs.push(diff)
    }
  }
  return diffs
}

/**
 * Clicks a choice's interactive target: the nested input of a label, or the choice element itself.
 *
 * @param choice - The choice to activate.
 * @returns Whether an HTML target was found and clicked.
 */
function clickChoice(choice: Element): boolean {
  const target = choice.matches('label')
    ? choice.querySelector('input')
    : choice
  // Only HTML elements expose click()
  if (!(target instanceof HTMLElement)) {
    return false
  }
  target.click()
  return true
}

/**
 * Waits two animation frames so layout and styles settle after a choice click.
 *
 * @returns Resolves after two animation frames.
 */
async function waitTwoFrames(): Promise<void> {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        resolve()
      })
    })
  })
}

/**
 * Activates one member of a group and returns its shift fault line when any still-visible sibling moved.
 *
 * @param group - One parent and its choices.
 * @param index - Position of the member to click.
 * @returns Fault line, or `null` when the member was skipped, dismissed itself or kept all siblings still.
 */
async function faultOfMember(
  group: ChoiceGroup,
  index: number,
): Promise<string | null> {
  const before = snapshotGroup(group.parent, group.members)
  const chosen = before[index]
  const member = group.members[index]
  // Skip hidden members or those without an HTML click target
  if (
    chosen === undefined ||
    member === undefined ||
    !chosen.visible ||
    !clickChoice(member)
  ) {
    return null
  }
  await waitTwoFrames()
  const after = snapshotGroup(group.parent, group.members)
  // A control that hides itself on click is a dismiss action, not a selection chip
  if (after[index]?.visible !== true) {
    return null
  }
  const diffs = groupDiffs(before, after)
  return diffs.length > 0
    ? `choosing "${chosen.label}" in ${tagNameOf(group.parent)} moved ${diffs.slice(0, 3).join(', ')}`
    : null
}

/**
 * Tests one parent group by choosing up to sixteen of its choices in turn and reporting the first choice that changes
 * any still-visible sibling's width or place. A choice that hides itself (a remove or dismiss control) is skipped.
 *
 * @param group - One parent and its choices.
 * @returns The fault line for this group, or `null` when every choice keeps all siblings still.
 */
async function faultOfGroup(group: ChoiceGroup): Promise<string | null> {
  const limit = Math.min(group.members.length, 16)
  // Try each choice of the group in order
  for (let index = 0; index < limit; index += 1) {
    const fault = await faultOfMember(group, index)
    // Stop at the first choice that shifts a sibling
    if (fault !== null) {
      return fault
    }
  }
  return null
}

/** What {@link readChipShiftsReport} found on one page: shifting groups and whether any choice group was present. */
interface ChipShiftsReport {
  readonly faults: string[]
  readonly hasChoices: boolean
}

/**
 * Chooses each enabled choice on the page within its own parent and reports every parent where a choice changes any
 * still-visible sibling's width or place, along with whether any choice group was found.
 *
 * @returns The fault lines and whether the page had any checkable choice group at this width.
 */
async function readChipShiftsReport(): Promise<ChipShiftsReport> {
  const groups = choiceGroups()
  const faults: string[] = []
  // Check each choice group independently
  for (const group of groups) {
    const fault = await faultOfGroup(group)
    // Collect non-null faults
    if (fault !== null) {
      faults.push(fault)
    }
  }
  return { faults, hasChoices: groups.length > 0 }
}

/** Every function needed inside the browser page by {@link readChipShiftsIn} and {@link readChipShiftsReportIn}. */
const PAGE_FUNCTIONS: readonly ((...args: never[]) => unknown)[] = [
  tagNameOf,
  isShownChoice,
  isDisabledChoice,
  isCheckableChoice,
  choiceGroups,
  snapshotGroup,
  hasBoxShifted,
  diffOfPair,
  groupDiffs,
  clickChoice,
  waitTwoFrames,
  faultOfMember,
  faultOfGroup,
  readChipShiftsReport,
]

/**
 * Runs {@link readChipShiftsReport} inside a browser page by serializing its helper functions and awaiting the result.
 *
 * Called by `tests/site/specimen-chips.spec.ts` so a specimen with no choice groups at the first width can be resized
 * to the second width without reloading the page.
 *
 * @param page - The Playwright page with a specimen loaded.
 * @returns The fault lines and whether any choice group was present and clicked.
 *
 * @example
 * ```ts
 * await readChipShiftsReportIn(page) // => { faults: [], hasChoices: false }
 * ```
 */
export async function readChipShiftsReportIn(
  page: Page,
): Promise<ChipShiftsReport> {
  const sources = PAGE_FUNCTIONS.map((fn) => fn.toString()).join('\n')
  return page.evaluate(
    `(async () => {\n${sources}\nreturn readChipShiftsReport()\n})()`,
  )
}

/**
 * Runs {@link readChipShiftsReport} inside a browser page and returns only the fault lines.
 *
 * Called by `tests/site/specimen-chips.spec.ts`.
 *
 * @param page - The Playwright page with a specimen loaded.
 * @returns One fault line per group where choosing a chip shifts width or place.
 *
 * @example
 * ```ts
 * await readChipShiftsIn(page) // => []
 * ```
 */
export async function readChipShiftsIn(page: Page): Promise<string[]> {
  return (await readChipShiftsReportIn(page)).faults
}
