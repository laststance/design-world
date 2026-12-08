import type { Page } from '@playwright/test'

/**
 * The every-page read of chip width and place stability (`DESIGN.md`, "Sizes, states and words in a specimen": "A
 * choice changes no chip's width or place"; issue #403). Each visible choice of a parent is chosen in turn and every
 * still-visible sibling of the same parent is measured again: a dot, tick or heavier weight that appears only when
 * chosen widens the chip and pushes its neighbours across the row.
 *
 * Like `tests/site/specimen-fit.ts`, every helper below is a small function declaration with no external closure, and
 * {@link readChipShiftsIn} sends their sources to the page and calls {@link readChipShifts} there.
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
    const skip =
      parent === null ||
      parent.hasAttribute('data-width-changes') ||
      choice.hasAttribute('data-width-changes') ||
      !isShownChoice(choice) ||
      isDisabledChoice(choice)
    // Skip hidden, disabled or opted-out choices
    if (!skip) {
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
    const prev = before[index]
    const next = after[index]
    // A choice that disappeared or was already hidden is no layout shift
    if (
      prev === undefined ||
      next === undefined ||
      !prev.visible ||
      !next.visible
    ) {
      continue
    }
    const widthDelta = Math.abs(next.width - prev.width)
    const leftDelta = Math.abs(next.left - prev.left)
    const topDelta = Math.abs(next.top - prev.top)
    // Half a pixel absorbs subpixel rounding across engines; anything larger is a visible jump
    if (widthDelta > 0.5 || leftDelta > 0.5 || topDelta > 0.5) {
      diffs.push(
        `"${prev.label}" (${String(prev.width)}px at ${String(prev.left)},${String(prev.top)} -> ${String(next.width)}px at ${String(next.left)},${String(next.top)})`,
      )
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
    const before = snapshotGroup(group.parent, group.members)
    const chosen = before[index]
    const member = group.members[index]
    // Skip a choice that became hidden after an earlier click
    if (chosen === undefined || member === undefined || !chosen.visible) {
      continue
    }
    // Skip elements without an HTML click target
    if (!clickChoice(member)) {
      continue
    }
    await waitTwoFrames()
    const after = snapshotGroup(group.parent, group.members)
    // A control that hides or removes itself on click is a dismiss action, not a selection chip
    if (after[index]?.visible !== true) {
      continue
    }
    const diffs = groupDiffs(before, after)
    // Report the first shift found in this parent
    if (diffs.length > 0) {
      return `choosing "${chosen.label}" in ${tagNameOf(group.parent)} moved ${diffs.slice(0, 3).join(', ')}`
    }
  }
  return null
}

/**
 * Chooses each enabled choice on the page within its own parent and reports every parent where a choice changes any
 * still-visible sibling's width or place.
 *
 * @returns One fault line per shifting group; empty when every chip holds its width and place.
 *
 * @example
 * ```ts
 * await readChipShiftsIn(page) // => []
 * ```
 */
export async function readChipShifts(): Promise<string[]> {
  const faults: string[] = []
  // Check each choice group independently
  for (const group of choiceGroups()) {
    const fault = await faultOfGroup(group)
    // Collect non-null faults
    if (fault !== null) {
      faults.push(fault)
    }
  }
  return faults
}

/** Every function needed inside the browser page by {@link readChipShiftsIn}. */
const PAGE_FUNCTIONS: readonly ((...args: never[]) => unknown)[] = [
  tagNameOf,
  isShownChoice,
  isDisabledChoice,
  choiceGroups,
  snapshotGroup,
  groupDiffs,
  clickChoice,
  waitTwoFrames,
  faultOfGroup,
  readChipShifts,
]

/**
 * Runs {@link readChipShifts} inside a browser page by serializing its helper functions and awaiting the result.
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
  const sources = PAGE_FUNCTIONS.map((fn) => fn.toString()).join('\n')
  return page.evaluate(
    `(async () => {\n${sources}\nreturn readChipShifts()\n})()`,
  )
}
