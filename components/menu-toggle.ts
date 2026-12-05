import { revealCurrentRow } from './tree-scroll.ts'

/**
 * The attribute on `<html>` that opens Blume's navigation drawer. Blume's own drawer script (drawer-inert.ts)
 * follows it: it sets the toggle's `aria-expanded`, makes the page behind the drawer inert, closes it on Escape and
 * returns focus to the toggle.
 */
const NAV_OPEN_ATTRIBUTE = 'data-blume-nav-open'

/** Every control that opens or closes the drawer: the header's Menu button and the overlay behind the drawer. */
const NAV_TOGGLE = '[data-blume-nav-toggle]'

/** The header the drawer hangs from. */
const HEADER = '[data-blume-header]'

/** The width from which Blume shows the drawer as the sidebar (Tailwind's `lg`, 1024 px at the default font size). */
const DESKTOP_QUERY = '(min-width: 64rem)'

/**
 * Makes the header's Menu button open and close Blume's navigation drawer, the part of Blume that holds the section
 * links and the page tree below 1024 px.
 *
 * Blume's own header carries this behaviour in an inline script; the site's header replaces that header, so it
 * brings the behaviour here. {@link SiteHeader} runs it once per page load from its bundled script; clicks are
 * caught on the document, so the client router's page swaps keep it working. On open it hangs the drawer from the
 * header's bottom edge (`--blume-drawer-top`), as Blume does, and scrolls the page tree to the page's own row: the sections
 * stand still at the menu's top, and the tree under them opens with the row in view below the names of its group and area
 * (Blume's own script centres the row of the sidebar only, and the menu scrolls inside a box of its own); when the window
 * widens to the desktop layout it closes the drawer, so that no scroll lock outlives it.
 *
 * @param browserWindow - The window whose document holds the header and the drawer.
 * @param isDesktopWidth - Whether the window is at the desktop width; reads the window's media query unless given.
 * @param revealRow - Brings the page's row into view in the tree; {@link revealCurrentRow} unless a test gives its own.
 * @returns A function that removes the listeners again.
 *
 * @example
 * ```ts
 * installMenuToggle(window)
 * ```
 */
export function installMenuToggle(
  browserWindow: Window,
  isDesktopWidth: () => boolean = () =>
    browserWindow.matchMedia(DESKTOP_QUERY).matches,
  revealRow: (root: Document) => void = revealCurrentRow,
): () => void {
  const { document } = browserWindow
  const root = document.documentElement
  const listeners = new AbortController()

  const hangDrawerFromHeader = (): void => {
    const header = document.querySelector(HEADER)
    // A page without the site's header has nothing to hang the drawer from
    if (header) {
      root.style.setProperty(
        '--blume-drawer-top',
        `${header.getBoundingClientRect().bottom}px`,
      )
    }
  }

  document.addEventListener(
    'click',
    (event) => {
      const toggle =
        event.target instanceof Element
          ? event.target.closest(NAV_TOGGLE)
          : null
      // Only the Menu button and the overlay open or close the drawer
      if (!toggle) {
        return
      }
      const isOpen = root.toggleAttribute(NAV_OPEN_ATTRIBUTE)
      // Only an opening places the drawer under the header; a closing has nothing to place
      if (isOpen) {
        hangDrawerFromHeader()
        // The tree opens at the page's own row, wherever the reader left it the last time
        revealRow(document)
      }
    },
    { signal: listeners.signal },
  )

  browserWindow.addEventListener(
    'resize',
    () => {
      // A closed drawer has nothing to follow
      if (!root.hasAttribute(NAV_OPEN_ATTRIBUTE)) {
        return
      }
      // At the desktop width the drawer is the sidebar again
      if (isDesktopWidth()) {
        root.removeAttribute(NAV_OPEN_ATTRIBUTE)
      } else {
        hangDrawerFromHeader()
      }
    },
    { signal: listeners.signal },
  )

  return (): void => {
    listeners.abort()
  }
}
