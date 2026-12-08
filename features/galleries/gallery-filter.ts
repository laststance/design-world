/** The Galleries page's filter and its list, which the selectors below are looked for inside. */
const ROOT = '[data-gallery-filter-root]'

/** The controls of the filter, which stay hidden until this script is there to answer them. */
const FILTERS = '[data-gallery-filters]'

/** A button of a kind: its attribute holds the kind's id, empty for "All". */
const KIND_BUTTON = '[data-gallery-kind]'

/** The place that says how many galleries show. */
const STATUS = '[data-gallery-status]'

/** A row of the list of galleries: its attribute holds the gallery's kind. */
const ROW = 'li[data-category]'

/**
 * Says how many galleries the list shows, as the filter's status line reads it.
 *
 * {@link chooseKind} writes it after each press; tests ask it with plain numbers.
 *
 * @param shown - How many galleries show.
 * @param total - How many galleries the page lists.
 * @returns "12 galleries" while every gallery shows, "3 galleries of 12" while a kind is chosen.
 *
 * @example
 * ```ts
 * galleryStatus(3, 12) // => '3 galleries of 12'
 * galleryStatus(12, 12) // => '12 galleries'
 * ```
 */
export function galleryStatus(shown: number, total: number): string {
  const count = `${String(shown)} ${shown === 1 ? 'gallery' : 'galleries'}`
  return shown === total ? count : `${count} of ${String(total)}`
}

/**
 * Shows the galleries of one kind, or all of them, and says so: the button of the kind is pressed and the others not,
 * a row of another kind is hidden, and the status line says how many show.
 *
 * {@link installGalleryFilter} calls it on each press; tests call it on a page of their own.
 *
 * @param root - The Galleries page's filter and its list.
 * @param kind - The kind's id, or an empty text for every kind.
 *
 * @example
 * ```ts
 * chooseKind(root, 'components') // the three galleries of components show
 * ```
 */
export function chooseKind(root: Element, kind: string): void {
  const rows = [...root.querySelectorAll<HTMLElement>(ROW)]
  // Each button says whether it is the kind chosen
  for (const button of root.querySelectorAll(KIND_BUTTON)) {
    button.setAttribute(
      'aria-pressed',
      String(button.getAttribute('data-gallery-kind') === kind),
    )
  }
  // Each row shows while it is of the kind chosen, or every kind is
  for (const row of rows) {
    row.hidden = kind !== '' && row.dataset.category !== kind
  }
  const status = root.querySelector(STATUS)
  // The status line says how many show, where the page has one
  if (status !== null) {
    status.textContent = galleryStatus(
      rows.filter((row) => !row.hidden).length,
      rows.length,
    )
  }
}

/**
 * Makes the Galleries page's filter answer: shows its controls, which stay hidden where no script runs (the page then
 * lists every gallery), and filters the list on a press of a kind. A press is caught on the document, so the client
 * router's page swaps keep it working.
 *
 * `GalleryRows.astro` runs it once from its bundled script.
 *
 * @param view - The page's window.
 * @returns A function that removes the listeners again.
 *
 * @example
 * ```ts
 * installGalleryFilter(window)
 * ```
 */
export function installGalleryFilter(view: Window): () => void {
  const { document } = view
  const listeners = new AbortController()
  const reveal = (): void => {
    document.querySelectorAll<HTMLElement>(FILTERS).forEach((filters) => {
      filters.hidden = false
    })
  }
  reveal()
  document.addEventListener('astro:page-load', reveal, {
    signal: listeners.signal,
  })
  document.addEventListener(
    'click',
    (event) => {
      const button =
        event.target instanceof Element
          ? event.target.closest(KIND_BUTTON)
          : null
      const root = button?.closest(ROOT)
      // Only a press on a kind of the filter filters
      if (button && root) {
        chooseKind(root, button.getAttribute('data-gallery-kind') ?? '')
      }
    },
    { signal: listeners.signal },
  )
  return (): void => {
    listeners.abort()
  }
}
