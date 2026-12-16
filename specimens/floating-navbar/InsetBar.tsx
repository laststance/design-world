import { Button } from '@base-ui/react/button'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent, ReactElement } from 'react'

import { isEscapeOfPage } from '../escape-key.ts'
import { AppScreen } from '../shared/AppScreen.tsx'
import { handFocus } from '../shared/hand-focus.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import { ArticlePage } from './ArticlePage.tsx'
import { PLAIN_LINKS, PRODUCT_DESTINATIONS } from './bar-content.ts'
import { isScrolled } from './bar-menu-model.ts'
import { BarDropdown } from './BarDropdown.tsx'
import {
  ARTICLE_SCROLLER_CLASS,
  BAR_FRAME_CLASS,
  BAR_GROUND_CLASS,
  BAR_ITEM_CLASS,
  BAR_MAIN_CLASS,
  BAR_NAV_CLASS,
  BAR_ROW_CLASS,
  BRAND_CLASS,
  GIVE_CLASS,
  SHEET_CLASS,
  SHEET_LINK_CLASS,
  SHEET_MAIN_CLASS,
} from './class-names.ts'
import { StateKey } from './StateKey.tsx'

/**
 * Floating navbar, Inset blurred bar: a bar that sticks 12px under the top of the page and floats 12px in from its
 * sides, on a blurred, see-through ground, while a made-up article scrolls under it. Its "Product" dropdown opens on
 * hover, focus and press and stays open while the pointer moves into it; Escape closes it with the focus back on its
 * button. Once content lies under the bar its ground turns denser, so that text keeps its contrast over a bright
 * picture. Where the bar itself is narrower than 46rem (736px; the screen's rail and the frame's sides come off the
 * window, so the window's own width would fold it too late) the links fold into one Menu button that opens a sheet of
 * the same material. Where the bar is narrower than 30rem it has no room for its main action either, and the sheet ends
 * with "Get Cindermoth" as its last row, so that a phone reader can reach it. A row of the sheet and Escape inside it
 * close it and give the focus back to the Menu button, a pick in the dropdown gives it back to "Product", and the bar's
 * own "Get Cindermoth" leads nowhere and keeps it (issue #594), each with the keyboard's ring only after a key. The key
 * of states under the article names the controls of the bar the reader has: Product where the links stand in a row,
 * Menu where they have folded (issue #1026).
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `floating-navbar--inset-blurred-bar`.
 *
 * @param props - The state the specimen starts in: `open` starts with the dropdown showing.
 * @returns The page with the bar, the article under it and the key of states.
 *
 * @example
 * ```tsx
 * <InsetBar initialState="open" />
 * ```
 */
export default function InsetBar({
  initialState,
}: SpecimenProps): ReactElement {
  const [hasScrolled, setHasScrolled] = useState(false)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [isBarFolded, setIsBarFolded] = useState(false)
  const sheetId = useId()
  const navRef = useRef<HTMLElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  // The bar folds its links into Menu by its own width (a container query), which no script decides: the key's line
  // reads whether Menu shows, before the first paint and again whenever the bar's width changes
  useLayoutEffect(() => {
    const nav = navRef.current
    const menuButton = menuButtonRef.current
    // Both are drawn with the bar; with either missing there is no bar to read
    if (nav === null || menuButton === null) {
      return undefined
    }
    const readFold = (): void => {
      setIsBarFolded(menuButton.checkVisibility())
    }
    readFold()
    const observer = new ResizeObserver(readFold)
    observer.observe(nav)
    return (): void => {
      observer.disconnect()
    }
  }, [])

  // The bar's ground changes once content lies under it. The page scrolls inside the screen's main area, and a scroll
  // does not bubble, so the listener takes it in the capture phase from whichever area scrolls
  useEffect(() => {
    const update = (event: Event): void => {
      // Only an area of the page that scrolls moves the bar's ground
      if (event.target instanceof HTMLElement) {
        setHasScrolled(isScrolled(event.target.scrollTop))
      }
    }
    document.addEventListener('scroll', update, {
      capture: true,
      passive: true,
    })
    return (): void => {
      document.removeEventListener('scroll', update, true)
    }
  }, [])

  // A row of the sheet leads nowhere in a picture of a site, and goes with the sheet it closes: the focus goes back to
  // the Menu button, never to the page body (a jump to the article would take the focus off the button again)
  const closeSheetFromRow = (event: MouseEvent<HTMLAnchorElement>): void => {
    event.preventDefault()
    setIsSheetOpen(false)
    handFocus(menuButtonRef.current)
  }

  // The bar's main action leads nowhere in a picture of a site: its jump would take the focus off it, so it keeps it
  const keepFocusOnMainAction = (
    event: MouseEvent<HTMLAnchorElement>,
  ): void => {
    event.preventDefault()
    handFocus(event.currentTarget)
  }

  const closeSheetOnEscape = (event: KeyboardEvent<HTMLElement>): void => {
    // Only an Escape of the page, with a sheet to close, is the sheet's: the sheet goes inert, so the focus inside it
    // goes back to the Menu button that opened it, never to the page body
    if (isEscapeOfPage(event.nativeEvent) && isSheetOpen) {
      setIsSheetOpen(false)
      handFocus(menuButtonRef.current)
    }
  }

  return (
    <AppScreen mainClassName={ARTICLE_SCROLLER_CLASS}>
      <div className="min-h-full shrink-0 pb-20">
        <div
          className={`${BAR_FRAME_CLASS} group/bar`}
          data-scrolled={hasScrolled ? '' : undefined}
        >
          <nav
            aria-label="Main"
            className={BAR_NAV_CLASS}
            onKeyDown={closeSheetOnEscape}
            ref={navRef}
          >
            <span aria-hidden="true" className={BAR_GROUND_CLASS} />
            <div className={BAR_ROW_CLASS}>
              <a className={BRAND_CLASS} href="#article">
                <span className={GIVE_CLASS}>
                  <svg
                    aria-hidden="true"
                    className="size-5 shrink-0 fill-none stroke-amber-300 stroke-2"
                    viewBox="0 0 24 24"
                  >
                    <path
                      d="M4 15c0-4 3-7 8-7s8 3 8 7-3 4-8 4-8 0-8-4z"
                      strokeLinejoin="round"
                    />
                  </svg>
                  Cindermoth
                </span>
              </a>
              <ul className="ml-2 hidden items-center gap-0.5 @min-[46rem]/bar:flex">
                <li>
                  <BarDropdown initialState={initialState} />
                </li>
                {PLAIN_LINKS.map((name) => (
                  <li key={name}>
                    <a className={BAR_ITEM_CLASS} href="#article">
                      <span className={GIVE_CLASS}>{name}</span>
                    </a>
                  </li>
                ))}
              </ul>
              <div className="ml-auto flex items-center gap-1">
                <span className="hidden @min-[46rem]/bar:block">
                  <a className={BAR_ITEM_CLASS} href="#article">
                    <span className={GIVE_CLASS}>Contact us</span>
                  </a>
                </span>
                <span className="hidden @min-[30rem]/bar:block">
                  <a
                    className={BAR_MAIN_CLASS}
                    href="#article"
                    onClick={keepFocusOnMainAction}
                  >
                    <span className={GIVE_CLASS}>Get Cindermoth</span>
                  </a>
                </span>
                <span className="@min-[46rem]/bar:hidden">
                  <Button
                    aria-controls={sheetId}
                    aria-expanded={isSheetOpen}
                    className={BAR_ITEM_CLASS}
                    data-popup-open={isSheetOpen ? '' : undefined}
                    onClick={() => {
                      setIsSheetOpen((current) => !current)
                    }}
                    ref={menuButtonRef}
                  >
                    <span className={GIVE_CLASS}>Menu</span>
                  </Button>
                </span>
              </div>
            </div>
            <div
              className={SHEET_CLASS}
              data-open={isSheetOpen ? '' : undefined}
              id={sheetId}
              inert={!isSheetOpen}
            >
              {PRODUCT_DESTINATIONS.map((destination) => (
                <a
                  className={SHEET_LINK_CLASS}
                  href="#article"
                  key={destination.id}
                  onClick={closeSheetFromRow}
                >
                  {destination.title}
                </a>
              ))}
              {PLAIN_LINKS.map((name) => (
                <a
                  className={SHEET_LINK_CLASS}
                  href="#article"
                  key={name}
                  onClick={closeSheetFromRow}
                >
                  {name}
                </a>
              ))}
              <a
                className={SHEET_LINK_CLASS}
                href="#article"
                onClick={closeSheetFromRow}
              >
                Contact us
              </a>
              {/* The bar's main action, last, where the bar has no room for it */}
              <a
                className={SHEET_MAIN_CLASS}
                href="#article"
                onClick={closeSheetFromRow}
              >
                Get Cindermoth
              </a>
            </div>
          </nav>
        </div>
        <ArticlePage />
        <StateKey isBarFolded={isBarFolded} />
      </div>
    </AppScreen>
  )
}
