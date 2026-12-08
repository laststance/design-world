/** The mark of a control of the site that opens the search dialog: the "Page not found" page's search field. */
const OPENER_FIELD = '[data-open-search]'

/** Blume's own button in the top bar. Blume's script listens on this one alone, and it opens the dialog. */
const BLUME_SEARCH_BUTTON = '[data-blume-search-open]'

/** The documents that have the listener, so that a second call for one of them adds none. */
const documentsListening = new WeakSet<Document>()

/**
 * Makes a control marked `data-open-search` open the site's search dialog, by whatever press the browser turns into a
 * click: the mouse, Enter or Space on the focused button, and a tap.
 *
 * The dialog is Blume's, in the top bar, and Blume's script binds only its own button
 * (`data-blume-search-open`), so the field clicks that button. {@link NotFound} runs it once per page load from its
 * bundled script; the click is caught on the document, so the client router's page swaps keep it working, and a second
 * call for the same document adds no second listener (the dialog would open twice).
 *
 * @param browserDocument - The document that holds the control and the top bar.
 * @returns A function that removes the listener again; one that does nothing when the document had it already.
 *
 * @example
 * ```ts
 * installSearchOpener(document)
 * ```
 */
export function installSearchOpener(browserDocument: Document): () => void {
  // A document that listens already needs no second listener
  if (documentsListening.has(browserDocument)) {
    return (): void => undefined
  }
  documentsListening.add(browserDocument)
  const listeners = new AbortController()

  browserDocument.addEventListener(
    'click',
    (event) => {
      const field =
        event.target instanceof Element
          ? event.target.closest(OPENER_FIELD)
          : null
      // Only a press on the field opens the dialog
      if (!field) {
        return
      }
      // WebKit leaves focus on body after clicking a button; focusing the field lets the dialog restore focus to it on close
      if (field instanceof HTMLElement) {
        field.focus({ preventScroll: true })
      }
      // A page without Blume's search button has nothing to open, and the press does nothing
      browserDocument.querySelector<HTMLElement>(BLUME_SEARCH_BUTTON)?.click()
    },
    { signal: listeners.signal },
  )

  return (): void => {
    listeners.abort()
    documentsListening.delete(browserDocument)
  }
}
