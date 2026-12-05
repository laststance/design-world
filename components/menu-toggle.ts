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

/** The drawer itself: the panel that is the page tree's sidebar from 64rem and the menu below it. */
const DRAWER = '[data-blume-nav-drawer]'

/** The width from which Blume shows the drawer as the sidebar (Tailwind's `lg`, 1024 px at the default font size). */
const DESKTOP_QUERY = '(min-width: 64rem)'

/**
 * Makes the header's Menu button open and close Blume's navigation drawer, the part of Blume that holds the section
 * links and the page tree below 1024 px.
 *
 * Blume's own header carries this behaviour in an inline script; the site's header replaces that header, so it
 * brings the behaviour here. {@link SiteHeader} runs it once per page load from its bundled script; clicks are
 * caught on the document, so the client router's page swaps keep it working. On open it hangs the drawer from the
 * header's bottom edge (`--blume-drawer-top`), as Blume does, and puts the drawer at its top: Blume's own script
 * centres the current row of the page tree when a page loads, which would leave the menu opened in the middle of
 * the tree with its sections out of sight above; when the window widens to the desktop layout it closes the drawer,
 * so that no scroll lock outlives it.
 *
 * @param browserWindow - The window whose document holds the header and the drawer.
 * @param isDesktopWidth - Whether the window is at the desktop width; reads the window's media query unless given.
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
        // The menu opens at its top, where the sections are, whatever row of the tree Blume's script centred
        const drawer = document.querySelector(DRAWER)
        // A page without a drawer has nothing to put at its top
        if (drawer) {
          drawer.scrollTop = 0
        }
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
