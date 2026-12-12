import { useRef, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import { filterArticles } from './articles.ts'
import { SCROLLER_CLASS } from './class-names.ts'
import { FakePage } from './FakePage.tsx'
import {
  PHASE_NAMES,
  TOP_ZONE_PX,
  isHeaderVisible,
  phaseOf,
} from './header-model.ts'
import { PageHeader } from './PageHeader.tsx'
import { scrollerBy, scrollerTo } from './scroll-dom.ts'
import { ScrollTools } from './ScrollTools.tsx'
import { StateKey } from './StateKey.tsx'
import { useAlmanacView } from './use-almanac-view.ts'
import { useScrollHeader } from './use-scroll-header.ts'

/** How far Scroll down goes, in px. */
const SCROLL_DOWN_PX = 240

/** How far Scroll up goes, in px: less than Scroll down, so that a press up is the short move that brings the header back. */
const SCROLL_UP_PX = 120

/**
 * Hide-on-scroll header: a made-up almanac page in a scroll container with a sticky header. The header slides out of
 * the page when the page is scrolled down past its first screen and slides back in at the first scroll up, wherever the
 * page stands. It stays while the page is at the top, while focus is on one of its controls (the search field, the
 * menu button) and for as long as the menu stays open. The container takes the keyboard (it has a name and a tab stop), three
 * buttons scroll it for a finger or a keyboard, and a panel names the header's state and the page's offset. With less
 * motion asked for, the header is in or out at once. A key under the page names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `hide-on-scroll-header--almanac`. The state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its page, its header and its key.
 *
 * @example
 * ```tsx
 * <HideOnScrollHeader />
 * ```
 */
export default function HideOnScrollHeader(): ReactElement {
  const isMotionReduced = useReducedMotion()
  const scrollerRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  const [state, dispatch] = useScrollHeader(
    scrollerRef,
    headerRef,
    isMotionReduced,
  )
  const { query, onQueryChange, section, onSectionChange } = useAlmanacView()
  // The open menu is drawn inside the specimen's own landmark, which the page gives it once it is on the screen
  const [menuHost, setMenuHost] = useState<HTMLElement | null>(null)

  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
        <header className="flex flex-col gap-1" data-specimen-head="">
          <h1 className="text-xl font-semibold text-neutral-50">
            Hide-on-scroll header
          </h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            Scroll the page below: scrolling down sends the header away, and the
            first scroll up brings it back. Focus the page and press Page Down,
            or use the buttons.
          </p>
        </header>
        <ScrollTools
          direction={state.direction}
          onBackToTop={() => {
            scrollerTo(scrollerRef.current, 0, isMotionReduced)
          }}
          onScrollDown={() => {
            scrollerBy(scrollerRef.current, SCROLL_DOWN_PX, isMotionReduced)
          }}
          onScrollUp={() => {
            scrollerBy(scrollerRef.current, -SCROLL_UP_PX, isMotionReduced)
          }}
          phaseName={PHASE_NAMES[phaseOf(state)]}
          scrollTop={state.scrollTop}
        />
        {/* The page is a named region with a tab stop, so the keyboard can scroll it */}
        <div
          aria-label="Almanac page, scrolls"
          className={SCROLLER_CLASS}
          data-specimen-start=""
          ref={scrollerRef}
          role="region"
          tabIndex={0}
        >
          <PageHeader
            headerRef={headerRef}
            isScrolled={state.scrollTop > TOP_ZONE_PX}
            isVisible={isHeaderVisible(state)}
            onMenuOpenChange={(isOpen) => {
              dispatch({ type: 'menu', isOpen })
            }}
            menuHost={menuHost}
            onQueryChange={onQueryChange}
            onSectionChange={onSectionChange}
            query={query}
            section={section}
          />
          <FakePage articles={filterArticles(query)} section={section} />
        </div>
        <div ref={setMenuHost} />
        <StateKey />
      </div>
    </AppScreen>
  )
}
