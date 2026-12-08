/** What "Copy page" shows after a press: the copy landed, it failed, or the pill is at rest (`null`). */
type CopyState = 'copied' | 'failed' | null

/** The words Blume flashes on the label after a press, as its page actions carry them. */
interface CopyWords {
  /** The words of a copy that landed ("Copied!"). */
  readonly copied: string
  /** The words of a copy that failed ("Copy failed"). */
  readonly failed: string
}

/** Any Blume page actions block on the page (doc right rail, mobile dropdown, or {@link PageActionsRow}). */
const ACTIONS = '[data-blume-page-actions]'

/** Blume's "Copy page" button. */
const COPY_BUTTON = '[data-blume-copy-page]'

/** The label inside the button whose words Blume swaps on a press. */
const COPY_LABEL = '[data-blume-copy-label]'

/** The attribute on the button that names its state for theme.css. */
const STATE_ATTRIBUTE = 'data-copy-state'

/** The attribute that marks the check icon this module adds to the button. */
const CHECK_ATTRIBUTE = 'data-copy-check'

/** The SVG namespace, for the check icon. */
const SVG_NS = 'http://www.w3.org/2000/svg'

/** The check's one stroke, drawn for the site on a 24-unit box as the copy icon is. */
const CHECK_PATH = 'M4.5 12.5l5 5L19.5 7'

/**
 * Tells the state "Copy page" is in from the words its label shows: Blume writes the same flash for a copy that landed
 * and one that failed, so the words are the only sign of which it was.
 *
 * {@link watchCopyState} calls it each time the label's words change.
 *
 * @param label - The label's words.
 * @param words - The words Blume flashes for each outcome.
 * @returns `'copied'`, `'failed'`, or `null` while the label shows its own words.
 *
 * @example
 * ```ts
 * copyStateOf('Copied!', { copied: 'Copied!', failed: 'Copy failed' }) // => 'copied'
 * copyStateOf('Copy page', { copied: 'Copied!', failed: 'Copy failed' }) // => null
 * ```
 */
export function copyStateOf(label: string, words: CopyWords): CopyState {
  const shown = label.trim()
  // A copy that landed, a copy that failed, or the label's own words
  if (shown === words.copied) {
    return 'copied'
  }
  return shown === words.failed ? 'failed' : null
}

/**
 * Adds the check icon to the button, once, after its copy icon: theme.css stacks the two in one place and shows the
 * check only while the copy has landed. It is a picture with no words, hidden from assistive technology, since the
 * label says "Copied!".
 *
 * @param button - Blume's "Copy page" button.
 */
function addCheckIcon(button: Element): void {
  // A button that has its check already keeps it
  if (button.querySelector(`[${CHECK_ATTRIBUTE}]`) !== null) {
    return
  }
  const document = button.ownerDocument
  const icon = document.createElementNS(SVG_NS, 'svg')
  icon.setAttribute(CHECK_ATTRIBUTE, '')
  icon.setAttribute('aria-hidden', 'true')
  icon.setAttribute('viewBox', '0 0 24 24')
  icon.setAttribute('width', '16')
  icon.setAttribute('height', '16')
  icon.setAttribute('fill', 'none')
  icon.setAttribute('stroke', 'currentColor')
  icon.setAttribute('stroke-width', '2')
  icon.setAttribute('stroke-linecap', 'round')
  icon.setAttribute('stroke-linejoin', 'round')
  const path = document.createElementNS(SVG_NS, 'path')
  path.setAttribute('d', CHECK_PATH)
  icon.append(path)
  button.append(icon)
}

/**
 * Watches the label of every "Copy page" of the page's actions rows and names the button's state in its
 * `data-copy-state` attribute: `copied` after a copy that landed, `failed` after one that failed, and no attribute once
 * the label shows its own words again. theme.css shows the check icon for `copied` and keeps the copy icon for `failed`.
 *
 * {@link installCopyState} calls it on every page the client router shows; tests call it on a document of their own.
 *
 * @param root - The document, or any node that holds the actions rows.
 * @returns A function that stops watching.
 *
 * @example
 * ```ts
 * const stop = watchCopyState(document)
 * stop()
 * ```
 */
export function watchCopyState(root: ParentNode): () => void {
  const observers: MutationObserver[] = []
  // Each actions row has its own words and its own button
  for (const actions of root.querySelectorAll(ACTIONS)) {
    const button = actions.querySelector(COPY_BUTTON)
    const label = actions.querySelector(COPY_LABEL)
    // A row without Blume's button and its label has nothing to watch
    if (button === null || label === null) {
      continue
    }
    const words: CopyWords = {
      copied: actions.getAttribute('data-i18n-copied') ?? 'Copied!',
      failed: actions.getAttribute('data-i18n-copy-failed') ?? 'Copy failed',
    }
    addCheckIcon(button)
    const observer = new MutationObserver(() => {
      const state = copyStateOf(label.textContent, words)
      // A label back on its own words leaves the button at rest
      if (state === null) {
        button.removeAttribute(STATE_ATTRIBUTE)
      } else {
        button.setAttribute(STATE_ATTRIBUTE, state)
      }
    })
    observer.observe(label, {
      characterData: true,
      childList: true,
      subtree: true,
    })
    observers.push(observer)
  }
  return (): void => {
    observers.forEach((observer) => {
      observer.disconnect()
    })
  }
}

/**
 * Watches "Copy page" on the page now and on every page Astro's client router brings in after it, each time watching
 * the new page's buttons alone.
 *
 * `SiteHeader.astro` runs it once from its bundled script so every page (entry actions row, doc rail, mobile dropdown)
 * swaps its copy icon to a check when a copy lands.
 *
 * @param view - The page's window.
 * @returns A function that stops watching and removes the listener.
 *
 * @example
 * ```ts
 * installCopyState(window)
 * ```
 */
export function installCopyState(view: Window): () => void {
  let stop = (): void => {}
  const watch = (): void => {
    stop()
    stop = watchCopyState(view.document)
  }
  watch()
  view.document.addEventListener('astro:page-load', watch)
  return (): void => {
    stop()
    view.document.removeEventListener('astro:page-load', watch)
  }
}
