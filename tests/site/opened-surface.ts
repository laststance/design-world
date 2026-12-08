import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

import type { Locator, Page } from '@playwright/test'
import { expect } from '@playwright/test'

import { builtAddresses } from './built-pages.ts'
import { measureHitAreas } from './hit-area.ts'

/** Controls that open a drawer, dialog, popover, menu, listbox or disclosure when pressed. */
const OPENER_SELECTOR = [
  'button[aria-haspopup]',
  '[role="button"][aria-haspopup]',
  'button[aria-expanded="false"]',
  '[role="button"][aria-expanded="false"]',
  '[role="combobox"][aria-expanded="false"]',
  'button[popovertarget]',
  'details:not([open]) > summary',
].join(', ')

/** Targets inside an opened surface, matching `hit-area.ts`. */
const TARGET_SELECTOR = [
  'a[href]',
  'button',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  'summary',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[role="radio"]',
  '[role="option"]',
  '[role="combobox"]',
].join(', ')

/** Roles and markers that identify an opened popup, dialog, menu or popover. */
const POPUP_SELECTOR = [
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[role="menu"]',
  '[role="listbox"]',
  '[role="tooltip"]',
  '[data-open][role]',
  '[data-side]',
  ':popover-open',
].join(', ')

/** Maximum distinct openers pressed per specimen page so repeated cards do not multiply runtime. */
const MAX_OPENERS_PER_PAGE = 4

/** Source markers showing a React specimen directory can open a surface on press. */
const TSX_OPENER_MARKER =
  /aria-haspopup|aria-expanded|popovertarget|<details|@base-ui\/react\/(?:popover|menu|dialog|alert-dialog|select|combobox|drawer|accordion|context-menu)/u

/** Source markers showing a static HTML specimen can open a surface on press. */
const HTML_OPENER_MARKER = /popovertarget|<details|aria-haspopup/u

/** What pressing one opener measured: how many targets were checked and any that fell short of 44 by 44 px. */
export interface OpenedMeasurement {
  /** How many targets inside what opened were measured. */
  readonly measured: number
  /** Descriptions of targets under 44 by 44 px. */
  readonly small: readonly string[]
}

/** One opener found on a page before pressing it. */
interface OpenerCandidate {
  readonly index: number
  readonly label: string
}

/** Attributes of an opener recorded right before it is pressed. */
interface OpenerMeta {
  readonly controls: string | null
  readonly popovertarget: string | null
  readonly isSummary: boolean
}

/**
 * Reads all specimen source files inside one entry folder as one string.
 *
 * @param entryFolder - The entry folder name under `specimens/`.
 * @returns Concatenated source text, or empty string when the folder does not exist.
 */
function readEntrySources(entryFolder: string): string {
  const directory = join('specimens', entryFolder)
  // Static-only or missing folders have no TSX sources to inspect
  if (!existsSync(directory)) {
    return ''
  }
  return readdirSync(directory)
    .filter((file) => /\.(?:tsx?|html)$/u.test(file))
    .map((file) => readFileSync(join(directory, file), 'utf8'))
    .join('\n')
}

/**
 * Tells whether one variant metadata file describes a specimen that can open a surface on press, returning its address.
 *
 * @param entryFolder - The entry folder under `variants/`.
 * @param fileName - The variant JSON file name.
 * @param entrySources - Cached source text of `specimens/<entryFolder>`.
 * @param builtSet - Built page addresses from `dist/`.
 * @returns The specimen address to visit (`?state=closed` for React specimens), or `null` when it has no opener.
 */
function openerAddressOfVariant(
  entryFolder: string,
  fileName: string,
  entrySources: string,
  builtSet: ReadonlySet<string>,
): string | null {
  const id = fileName.replace(/\.json$/u, '')
  const address = `/specimens/${id}`
  // Skip variants not present in the current build
  if (!builtSet.has(address)) {
    return null
  }
  const parsed: { readonly specimen?: unknown } = JSON.parse(
    readFileSync(join('variants', entryFolder, fileName), 'utf8'),
  )
  const specimen = typeof parsed.specimen === 'string' ? parsed.specimen : ''
  // React specimens start at `?state=closed` so initially-open specimens are opened by pressing their opener
  if (specimen.endsWith('.tsx')) {
    return TSX_OPENER_MARKER.test(entrySources)
      ? `${address}?state=closed`
      : null
  }
  // Static HTML specimens are scanned when their markup carries a popover, disclosure or submenu opener
  if (specimen.endsWith('.html')) {
    const html = readFileSync(join('specimens', specimen), 'utf8')
    return HTML_OPENER_MARKER.test(html) ? address : null
  }
  return null
}

/**
 * Collects opener specimen addresses for one entry folder under `variants/`.
 *
 * @param entry - Entry folder name under `variants/`.
 * @param builtSet - Set of built HTML addresses.
 * @returns Opener specimen addresses in that entry folder.
 */
function openerAddressesInEntry(
  entry: string,
  builtSet: ReadonlySet<string>,
): string[] {
  const entryPath = join('variants', entry)
  // Skip non-directory files at the root of variants/
  if (!statSync(entryPath).isDirectory()) {
    return []
  }
  const sources = readEntrySources(entry)
  return readdirSync(entryPath)
    .toSorted()
    .filter((file) => file.endsWith('.json'))
    .map((file) => openerAddressOfVariant(entry, file, sources, builtSet))
    .filter((address): address is string => address !== null)
}

/**
 * Lists every built specimen page whose source contains an opener (drawer, dialog, popover, menu, select, combobox,
 * accordion, toggletip, submenu or disclosure).
 *
 * Called by `tests/site/opened-touch-targets.spec.ts` so every new opener specimen joins the scan automatically.
 *
 * @returns Sorted specimen addresses (`?state=closed` for React specimens).
 *
 * @example
 * ```ts
 * openerSpecimenAddresses().includes('/specimens/drawer--overlay?state=closed') // => true
 * ```
 */
export function openerSpecimenAddresses(): string[] {
  const builtSet = new Set(builtAddresses('.html'))
  return readdirSync('variants')
    .toSorted()
    .flatMap((entry) => openerAddressesInEntry(entry, builtSet))
}

/**
 * Finds live, visible opener elements in the browser page and returns up to {@link MAX_OPENERS_PER_PAGE} distinct
 * openers by accessible label.
 *
 * Runs inside the page via `page.evaluate`, so it closes over nothing outside itself.
 *
 * @param input - The opener CSS selector and maximum distinct openers to return.
 * @returns The opener indices (among live matched openers) and their labels.
 */
function listOpenersInPage(input: {
  readonly selector: string
  readonly limit: number
}): OpenerCandidate[] {
  const isDrawn = (element: Element): boolean =>
    element.checkVisibility({ visibilityProperty: true }) &&
    getComputedStyle(element).pointerEvents !== 'none'
  const isActive = (element: Element): boolean =>
    !element.matches(':disabled') && element.closest('[inert]') === null
  const hasBox = (element: Element): boolean => {
    const rect = element.getBoundingClientRect()
    return rect.width > 1 && rect.height > 1
  }
  const labelOf = (element: Element, index: number): string => {
    const raw = element.getAttribute('aria-label') ?? element.textContent ?? ''
    const clean = raw.replaceAll(/\s+/gu, ' ').trim().slice(0, 40)
    return clean === '' ? String(index) : clean
  }
  const live = [...document.querySelectorAll(input.selector)]
    .filter(isActive)
    .filter(isDrawn)
    .filter(hasBox)
  const byLabel = new Map<string, OpenerCandidate>()
  // Keep only the first occurrence of each distinct opener label
  for (const [index, element] of live.entries()) {
    const label = labelOf(element, index)
    // Preserve the earliest matching opener per label
    if (!byLabel.has(label)) {
      byLabel.set(label, { index, label })
    }
  }
  return [...byLabel.values()].slice(0, input.limit)
}

/**
 * Clears previous probe attributes and tags every element currently drawn on the page so newly opened surfaces can be
 * told apart after an opener is pressed.
 *
 * Runs inside the page via `page.evaluate`.
 */
function tagVisibleBeforeInPage(): void {
  // Record every element visible before the press so newly opened surfaces stand out
  for (const element of document.querySelectorAll('*')) {
    element.removeAttribute('data-probe-before')
    element.removeAttribute('data-probe-opener')
    element.removeAttribute('data-probe-opened')
    // Tag only elements already drawn before the press
    if (element.checkVisibility({ visibilityProperty: true })) {
      element.setAttribute('data-probe-before', '1')
    }
  }
}

/**
 * Marks and reads the live opener at the given index so Playwright can click it.
 *
 * Runs inside the page via `page.evaluate`.
 *
 * @param input - The opener selector and index among live openers.
 * @returns Opener metadata, or `null` when that opener is no longer live.
 */
function markOpenerInPage(input: {
  readonly selector: string
  readonly index: number
}): OpenerMeta | null {
  const isLive = (element: Element): boolean =>
    !element.matches(':disabled') &&
    element.closest('[inert]') === null &&
    element.checkVisibility({ visibilityProperty: true }) &&
    getComputedStyle(element).pointerEvents !== 'none'
  const target = [...document.querySelectorAll(input.selector)].filter(isLive)[
    input.index
  ]
  // Abort when the opener disappeared between discovery and press
  if (target === undefined) {
    return null
  }
  target.setAttribute('data-probe-opener', '1')
  return {
    controls: target.getAttribute('aria-controls'),
    popovertarget: target.getAttribute('popovertarget'),
    isSummary: target.localName === 'summary',
  }
}

/**
 * Marks the surface that opened after an opener was pressed with `data-probe-opened="1"`.
 *
 * Runs inside the page via `page.evaluate`.
 *
 * @param input - Opener metadata and selectors for popups and interactive targets.
 * @returns Whether an opened surface was found and marked.
 */
function markOpenedSurfaceInPage(input: {
  readonly meta: OpenerMeta
  readonly popupSelector: string
  readonly targetSelector: string
}): boolean {
  const isLive = (element: Element | null): element is Element =>
    element !== null &&
    element.closest('[inert]') === null &&
    element.checkVisibility({ visibilityProperty: true })

  const byId = (id: string | null): Element | null => {
    // Missing or empty id names no element
    if (id === null || id === '') {
      return null
    }
    const found = document.getElementById(id)
    return isLive(found) ? found : null
  }

  const opener = document.querySelector('[data-probe-opener="1"]')

  const directSurface = (): Element | null => {
    const popover = byId(input.meta.popovertarget)
    // A popovertarget opener names its opened popover directly
    if (popover !== null) {
      return popover
    }
    const parent = opener?.parentElement ?? null
    // A disclosure summary opens its parent details element
    if (input.meta.isSummary && parent?.localName === 'details') {
      return parent.hasAttribute('open') ? parent : null
    }
    return byId(opener?.getAttribute('aria-controls') ?? input.meta.controls)
  }

  const popupSurface = (): Element | null => {
    const candidates = [
      ...document.querySelectorAll(input.popupSelector),
    ].filter(
      (element) =>
        isLive(element) && !element.hasAttribute('data-probe-before'),
    )
    return candidates.at(-1) ?? null
  }

  const isNewControl = (element: Element): boolean =>
    isLive(element) &&
    !element.hasAttribute('data-probe-before') &&
    !element.matches(':disabled')

  const isNewParent = (element: Element | null): element is Element =>
    element !== null &&
    !element.hasAttribute('data-probe-before') &&
    element !== document.body

  const targetContainer = (): Element | null => {
    let ancestor: Element | null =
      [...document.querySelectorAll(input.targetSelector)].find(isNewControl) ??
      null
    // Walk up to the outermost newly appeared wrapper under body
    while (ancestor !== null && isNewParent(ancestor.parentElement)) {
      ancestor = ancestor.parentElement
    }
    return ancestor
  }

  const surface = directSurface() ?? popupSurface() ?? targetContainer()
  // Mark the opened surface so Playwright can run measureHitAreas on it alone
  if (surface === null) {
    return false
  }
  surface.setAttribute('data-probe-opened', '1')
  return true
}

/**
 * Formats targets that failed the 44 by 44 px hit-area check into readable lines.
 *
 * @param prefix - Specimen address and opener label prefix.
 * @param areas - Measurements from {@link measureHitAreas}.
 * @returns One line per undersized target.
 */
function formatSmallTargets(
  prefix: string,
  areas: Awaited<ReturnType<typeof measureHitAreas>>,
): string[] {
  return areas
    .filter((area) => !area.isEnough)
    .map(
      (area) =>
        `${prefix} ${area.target}: box ${String(area.box.width)}x${String(area.box.height)}, hit ${String(area.hit.width)}x${String(area.hit.height)}`,
    )
}

/**
 * Waits two animation frames so React portals, Base UI popups and layout effects settle after a press.
 *
 * @param page - The browser's page.
 */
async function waitTwoFrames(page: Page): Promise<void> {
  await page.evaluate(
    async () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      }),
  )
}

/**
 * Measures the surface opened after an opener has been clicked and marked with `data-probe-opener="1"`.
 *
 * @param page - The browser's page.
 * @param meta - Opener metadata captured before clicking.
 * @param label - Failure message prefix.
 * @returns Measured count and any undersized targets.
 */
async function measureMarkedOpener(
  page: Page,
  meta: OpenerMeta,
  label: string,
): Promise<OpenedMeasurement> {
  await waitTwoFrames(page)
  const hasOpened = await page.evaluate(markOpenedSurfaceInPage, {
    meta,
    popupSelector: POPUP_SELECTOR,
    targetSelector: TARGET_SELECTOR,
  })
  // Return zero targets when pressing the opener drew no surface
  if (!hasOpened) {
    return { measured: 0, small: [] }
  }
  const areas = await measureHitAreas(
    page.locator('[data-probe-opened="1"]').first(),
    { stopWhenEnough: true },
  )
  return {
    measured: areas.length,
    small: formatSmallTargets(label, areas),
  }
}

/**
 * Presses one explicit opener locator on the current page, finds what opened, and runs {@link measureHitAreas} on that
 * opened surface.
 *
 * Called by proof tests and explicit drawer/popup checks.
 *
 * @param page - The browser's page, already loaded.
 * @param opener - Locator for the opener control to press.
 * @param label - Name used in failure messages.
 * @returns How many targets were measured and any undersized ones.
 *
 * @example
 * ```ts
 * const result = await measureOpenedByLocator(page, page.getByRole('button', { name: 'Open' }), 'proof')
 * expect(result.small).toEqual([])
 * ```
 */
export async function measureOpenedByLocator(
  page: Page,
  opener: Locator,
  label: string,
): Promise<OpenedMeasurement> {
  await page.evaluate(tagVisibleBeforeInPage)
  const meta = await opener.evaluate((element): OpenerMeta => {
    element.setAttribute('data-probe-opener', '1')
    return {
      controls: element.getAttribute('aria-controls'),
      popovertarget: element.getAttribute('popovertarget'),
      isSummary: element.localName === 'summary',
    }
  })
  await opener.click()
  return measureMarkedOpener(page, meta, label)
}

/**
 * Reloads `address` when needed, presses one opener candidate and measures what opened.
 *
 * @param page - The browser's page.
 * @param address - Specimen address.
 * @param candidate - The opener candidate to press.
 * @param needsReload - Whether to reload the page first to restore its closed state.
 * @returns Measured count and any undersized targets.
 */
async function pressOneOpener(
  page: Page,
  address: string,
  candidate: OpenerCandidate,
  needsReload: boolean,
): Promise<OpenedMeasurement> {
  // Reload before the second and later openers so earlier popups cannot interfere
  if (needsReload) {
    await page.goto(address)
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
  }
  await page.evaluate(tagVisibleBeforeInPage)
  const meta = await page.evaluate(markOpenerInPage, {
    selector: OPENER_SELECTOR,
    index: candidate.index,
  })
  // Skip when the opener is absent on reload
  if (meta === null) {
    return { measured: 0, small: [] }
  }
  await page.locator('[data-probe-opener="1"]').click()
  return measureMarkedOpener(page, meta, `${address} [${candidate.label}]`)
}

/**
 * Loads one specimen address, discovers its live closed openers, presses each distinct opener on a clean load, and
 * measures every target inside what opened.
 *
 * Called by `tests/site/opened-touch-targets.spec.ts`.
 *
 * @param page - The browser's page in a touch-screen context.
 * @param address - Specimen address from {@link openerSpecimenAddresses}.
 * @returns Total measured opened targets and any targets under 44 by 44 px.
 *
 * @example
 * ```ts
 * const result = await measureOpenedOnSpecimen(page, '/specimens/drawer--overlay?state=closed')
 * expect(result.small).toEqual([])
 * ```
 */
export async function measureOpenedOnSpecimen(
  page: Page,
  address: string,
): Promise<OpenedMeasurement> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const openers = await page.evaluate(listOpenersInPage, {
    selector: OPENER_SELECTOR,
    limit: MAX_OPENERS_PER_PAGE,
  })
  let measured = 0
  const small: string[] = []
  // Press each distinct opener from a clean load
  for (const [step, candidate] of openers.entries()) {
    const result = await pressOneOpener(page, address, candidate, step > 0)
    measured += result.measured
    small.push(...result.small)
  }
  return { measured, small }
}
