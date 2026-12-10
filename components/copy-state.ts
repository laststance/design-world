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
 * The attribute of Blume's actions block that holds the route of the page's Markdown copy: its address, since the site
 * is served from the root with no base path (`blume.config.ts`).
 */
const MARKDOWN_ATTRIBUTE = 'data-md'

/** The id of the dialog that hands the reader the page's Markdown after a copy that failed, one for each page. */
const BY_HAND_ID = 'copy-by-hand'

/** The dialog's words: what to do when the Markdown is there to copy, and when it did not load either. */
const BY_HAND_WORDS = {
  title: 'Copy the page by hand',
  selected:
    'The page could not be copied for you. Its Markdown is selected below: copy it by hand.',
  missing:
    'The page could not be copied for you, and its Markdown did not load. Open it at its own address and copy it from there.',
} as const

/** What a failed copy leaves the reader: the address of the page's Markdown, and its text, or `null` when it did not load. */
interface FailedCopy {
  readonly address: string
  readonly markdown: string | null
}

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
 * Loads the page's Markdown copy again, for a reader whose clipboard refused it: the browser keeps the answer of
 * Blume's own load a moment ago, so this one is answered from its cache or with a short "not modified".
 *
 * @param address - The address of the Markdown copy, as Blume's actions block holds it.
 * @returns The Markdown, or `null` when it did not load.
 */
async function markdownAt(address: string): Promise<string | null> {
  try {
    const response = await fetch(address)
    return response.ok ? await response.text() : null
  } catch {
    // A network that failed leaves no Markdown to hand over
    return null
  }
}

/**
 * Makes the field that holds the page's Markdown: it cannot be edited, and its name says what it holds.
 *
 * @param document - The page's document.
 * @param markdown - The page's Markdown.
 * @returns The field.
 */
function markdownField(
  document: Document,
  markdown: string,
): HTMLTextAreaElement {
  const field = document.createElement('textarea')
  field.readOnly = true
  field.rows = 12
  field.spellcheck = false
  field.value = markdown
  field.setAttribute('aria-label', "The page's Markdown")
  return field
}

/**
 * Makes the pill that opens the page's Markdown at its own address, for a reader whose Markdown did not load.
 *
 * @param document - The page's document.
 * @param address - The address of the Markdown copy.
 * @returns The link.
 */
function markdownLink(document: Document, address: string): HTMLAnchorElement {
  const link = document.createElement('a')
  link.className = 'pill'
  link.href = address
  link.textContent = "Open the page's Markdown"
  return link
}

/**
 * Hands the reader the page's Markdown after a copy that failed, on the spot: a dialog opens over the page with the
 * Markdown in a field, selected whole and focused, under a line that asks the reader to copy it by hand. When the
 * Markdown did not load either, the line says so and a pill opens it at its own address. "Close" or Escape closes the
 * dialog and gives the focus back to "Copy page". A dialog of an earlier failure gives way to the new one.
 * `components/search-dialog.css`, which the top bar loads on every page, draws it (DESIGN.md, "The pill").
 *
 * {@link watchCopyState} calls it once the Markdown is loaded again after a copy that failed; tests call it directly.
 *
 * @param document - The page's document.
 * @param failed - The address of the page's Markdown and its text, or `null` for a text that did not load.
 * @param opener - "Copy page", which gets the focus back when the dialog closes.
 * @returns The open dialog.
 *
 * @example
 * ```ts
 * showCopyByHand(document, { address: '/atlas/components/drawer.md', markdown: '# Drawer' }, copyPageButton)
 * ```
 */
export function showCopyByHand(
  document: Document,
  failed: FailedCopy,
  opener: HTMLElement,
): HTMLDialogElement {
  document.getElementById(BY_HAND_ID)?.remove()
  const dialog = document.createElement('dialog')
  dialog.id = BY_HAND_ID
  dialog.className = 'copy-by-hand'
  dialog.setAttribute('aria-labelledby', `${BY_HAND_ID}-title`)
  dialog.setAttribute('aria-describedby', `${BY_HAND_ID}-line`)
  const title = document.createElement('h2')
  title.id = `${BY_HAND_ID}-title`
  title.textContent = BY_HAND_WORDS.title
  const line = document.createElement('p')
  line.id = `${BY_HAND_ID}-line`
  line.textContent =
    failed.markdown === null ? BY_HAND_WORDS.missing : BY_HAND_WORDS.selected
  const field =
    failed.markdown === null ? null : markdownField(document, failed.markdown)
  const closing = document.createElement('form')
  closing.method = 'dialog'
  const close = document.createElement('button')
  close.className = 'pill'
  close.type = 'submit'
  close.textContent = 'Close'
  closing.append(close)
  dialog.append(
    title,
    line,
    field ?? markdownLink(document, failed.address),
    closing,
  )
  // The focus goes back where the reader asked for the copy: the browser's own return goes to what had the focus, which
  // a press on a button never gives it in Safari
  dialog.addEventListener(
    'close',
    () => {
      opener.focus()
    },
    { once: true },
  )
  document.body.append(dialog)
  dialog.showModal()
  // The Markdown stands selected whole in its focused field, which shows its top: a selection scrolls a field to its end
  if (field !== null) {
    field.focus()
    field.setSelectionRange(0, field.value.length, 'backward')
    field.scrollTop = 0
  }
  return dialog
}

/**
 * Loads the page's Markdown after a copy that failed and hands it to the reader in {@link showCopyByHand}.
 *
 * @param actions - The actions block whose "Copy page" failed, which holds the Markdown's address.
 * @param opener - Its "Copy page".
 */
async function offerCopyByHand(
  actions: Element,
  opener: HTMLElement,
): Promise<void> {
  const address = actions.getAttribute(MARKDOWN_ATTRIBUTE)
  // A block with no address has no Markdown to hand over
  if (address === null) {
    return
  }
  const markdown = await markdownAt(address)
  // The page the copy was asked on has gone while the Markdown loaded
  if (!actions.isConnected) {
    return
  }
  showCopyByHand(actions.ownerDocument, { address, markdown }, opener)
}

/**
 * Watches the label of every "Copy page" of the page's actions rows and names the button's state in its
 * `data-copy-state` attribute: `copied` after a copy that landed, `failed` after one that failed, and no attribute once
 * the label shows its own words again. theme.css shows the check icon for `copied` and keeps the copy icon for `failed`.
 * After a copy that failed it hands the reader the page's Markdown to copy by hand ({@link showCopyByHand}).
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
    const button = actions.querySelector<HTMLElement>(COPY_BUTTON)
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
      // Each flash of a copy that failed hands the reader the Markdown to copy by hand
      if (state === 'failed') {
        void offerCopyByHand(actions, button)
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
 * swaps its copy icon to a check when a copy lands, and hands the reader the Markdown to copy by hand when one fails.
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
