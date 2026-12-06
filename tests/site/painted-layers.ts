/**
 * What a reader sees stacked on a specimen page, read inside the page.
 *
 * Every function here runs in the browser (`page.evaluate(readX)`), so each uses nothing outside itself. The page behind
 * a dialog is `inert`, which takes an element out of a press (`document.elementFromPoint` skips it) and not out of the
 * picture: a first layer drawn over a dialog still shows. Each function therefore asks twice where it matters, as the
 * page answers a press and with the `inert` of the page lifted for the moment of asking, which is what is drawn.
 */

/** What {@link readControlsCoveredByLayers} found in the open dialog. */
export interface DialogControlsReport {
  /** How many controls the dialog holds: buttons, switches and links. */
  readonly controls: number
  /** One line for each control that something else is on top of, in either way of asking; none when each is on top. */
  readonly covered: string[]
}

/**
 * Asks the browser what is painted at the centre of every control of the open dialog, as the page answers a press and
 * as the page is drawn.
 *
 * The cookie specimens' layer spec calls it with `page.evaluate`, once a dialog is open.
 *
 * @returns How many controls the dialog holds, and one line for each that something else is on top of.
 *
 * @example
 * ```ts
 * const { controls, covered } = await page.evaluate(readControlsCoveredByLayers)
 * ```
 */
export function readControlsCoveredByLayers(): DialogControlsReport {
  /** Names an element the way a reader meets it: its tag, then its label or its own words. */
  const nameOf = (element: Element | null): string =>
    element === null
      ? 'nothing'
      : `${element.localName} "${element.getAttribute('aria-label') ?? element.textContent.replace(/\s+/gu, ' ').trim().slice(0, 28)}"`
  /** Runs a read with the page behind the dialog reachable, and puts its `inert` back. */
  const reachable = <Read>(read: () => Read): Read => {
    const lifted = Array.from(document.querySelectorAll('[inert]'))
    lifted.forEach((element) => {
      element.removeAttribute('inert')
    })
    try {
      return read()
    } finally {
      lifted.forEach((element) => {
        element.setAttribute('inert', '')
      })
    }
  }
  const dialog = document.querySelector('[role="dialog"]')
  const controls = Array.from(
    dialog?.querySelectorAll('button, [role="switch"], a[href]') ?? [],
  )
  const covered = controls.flatMap((control) => {
    // The dialog's body scrolls, so each control is brought into its window first
    control.scrollIntoView({ block: 'nearest' })
    const box = control.getBoundingClientRect()
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    const pressed = document.elementFromPoint(x, y)
    const drawn = reachable(() => document.elementFromPoint(x, y))
    const isOnTop = (hit: Element | null): boolean =>
      hit !== null && control.contains(hit)
    return isOnTop(pressed) && isOnTop(drawn)
      ? []
      : [
          `${nameOf(control)} is under ${nameOf(drawn)} as drawn and under ${nameOf(pressed)} as pressed`,
        ]
  })
  return { controls: controls.length, covered }
}

/** What {@link readFirstLayerButtonsOnTop} found in the first layer. */
export interface FirstLayerReport {
  /** How many buttons the first layer holds. */
  readonly buttons: number
  /** The words of each button that is drawn on top at its own centre, over the scrim; none when the scrim covers them all. */
  readonly onTop: string[]
}

/**
 * Asks the browser which buttons of the first layer are drawn on top at their own centres while a dialog is open: the
 * scrim and the dialog stand over the first layer, so a button that is on top is a first layer painted over them.
 *
 * The cookie specimens' layer spec calls it with `page.evaluate`, once a dialog is open over a first layer.
 *
 * @returns How many buttons the first layer holds, and the words of the ones drawn on top.
 *
 * @example
 * ```ts
 * const { buttons, onTop } = await page.evaluate(readFirstLayerButtonsOnTop)
 * ```
 */
export function readFirstLayerButtonsOnTop(): FirstLayerReport {
  const buttons = Array.from(
    document.querySelectorAll('[aria-label="Cookie notice"] button'),
  )
  const lifted = Array.from(document.querySelectorAll('[inert]'))
  lifted.forEach((element) => {
    element.removeAttribute('inert')
  })
  /** Tells whether the button lies wholly inside the window, where its centre can be seen. */
  const isInWindow = (box: DOMRect): boolean =>
    box.top >= 0 &&
    box.bottom <= window.innerHeight &&
    box.left >= 0 &&
    box.right <= window.innerWidth
  const onTop = buttons
    .filter((button) => isInWindow(button.getBoundingClientRect()))
    .filter((button) => {
      const box = button.getBoundingClientRect()
      const hit = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      )
      return hit !== null && button.contains(hit)
    })
    .map((button) => button.textContent.replace(/\s+/gu, ' ').trim())
  lifted.forEach((element) => {
    element.setAttribute('inert', '')
  })
  return { buttons: buttons.length, onTop }
}

/** What {@link readSampleBarUnderScrim} found over the sample bar. */
export interface SampleBarReport {
  /** How many points of the lattice over the bar lie inside the window. */
  readonly measured: number
  /** One line for each point where the scrim, and not the bar or the dialog, is drawn. */
  readonly dimmed: string[]
}

/**
 * Asks the browser what is drawn over the sample bar (the words that say what an answer costs) while a dialog is open:
 * at each point of a lattice over the bar it must be the bar itself or the dialog, never the scrim that dims the shop.
 *
 * The cookie specimens' layer spec calls it with `page.evaluate`, once a dialog is open.
 *
 * @returns How many points were asked, and the ones the scrim covers.
 *
 * @example
 * ```ts
 * const { measured, dimmed } = await page.evaluate(readSampleBarUnderScrim)
 * ```
 */
export function readSampleBarUnderScrim(): SampleBarReport {
  const bar = document.querySelector('[role="status"]')?.parentElement
  const dialog = document.querySelector('[role="dialog"]')
  // The button that opened the dialog scrolled the page: the bar is read where the page starts
  document.querySelectorAll('main').forEach((scroller) => {
    scroller.scrollTop = 0
  })
  const box = bar?.getBoundingClientRect() ?? new DOMRect()
  // A lattice of eight columns and three rows over the bar's box
  const lattice = Array.from({ length: 24 }, (_, index) => ({
    x: box.left + ((Math.floor(index / 3) + 0.5) * box.width) / 8,
    y: box.top + (((index % 3) + 0.5) * box.height) / 3,
  })).filter(
    ({ x, y }) =>
      x >= 0 && y >= 0 && x <= window.innerWidth && y <= window.innerHeight,
  )
  const lifted = Array.from(document.querySelectorAll('[inert]'))
  lifted.forEach((element) => {
    element.removeAttribute('inert')
  })
  const dimmed = lattice.flatMap(({ x, y }) => {
    const hit = document.elementFromPoint(x, y)
    const isDrawn = (owner: Element | null | undefined): boolean =>
      hit !== null &&
      owner !== null &&
      owner !== undefined &&
      owner.contains(hit)
    return isDrawn(bar) || isDrawn(dialog)
      ? []
      : [
          `${String(Math.round(x))},${String(Math.round(y))} under ${hit?.localName ?? 'nothing'}`,
        ]
  })
  lifted.forEach((element) => {
    element.setAttribute('inert', '')
  })
  return { measured: lattice.length, dimmed }
}
