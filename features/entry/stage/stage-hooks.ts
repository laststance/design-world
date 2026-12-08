import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { RefObject } from 'react'

import { pagePath } from '../../../lib/page-moves.ts'

import {
  focusAfterStepGone,
  scrollLeftAfterWheel,
  scrollLeftForStep,
  scrollLeftToReveal,
  tabsOutOfSight,
} from './tab-scroll.ts'
import type { TabBox, TabSide, TabsOutOfSight } from './tab-scroll.ts'
import {
  askedVariantId,
  keepSamePageHistoryInPlace,
  keepSamePageLinksInPlace,
  replaceUnknownVariantAddress,
  selectedVariantId,
  selectVariant,
  subscribeToVariantAddress,
} from './variant-address.ts'

/**
 * Follows a CSS media query (`(pointer: fine)`, `(prefers-reduced-motion: reduce)`), so that the stage decides as
 * the page's CSS does.
 *
 * The stage calls it while it renders. On the server, and while the island hydrates, it returns the given value.
 *
 * @param query - The media query.
 * @param serverValue - What to assume before the browser is asked.
 * @returns Whether the query matches.
 *
 * @example
 * ```ts
 * const pointerIsFine = useMediaQuery('(pointer: fine)', true)
 * ```
 */
export function useMediaQuery(query: string, serverValue: boolean): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return (): void => {
        list.removeEventListener('change', onChange)
      }
    },
    () => window.matchMedia(query).matches,
    () => serverValue,
  )
}

/**
 * Holds which variant the stage shows, read from the mark that the page's address (`?variant=<id>`) puts on `<html>`,
 * so that a shared link opens on its variant; an unknown id shows the first. On the server, and while the island
 * hydrates, it is the first variant, as the server rendered; the inline head line and the page's CSS show the
 * address's variant until then. While the stage is mounted, links to a place on the page and moves through history
 * that stay on it do not load the page again ({@link keepSamePageLinksInPlace}, {@link keepSamePageHistoryInPlace}).
 * A switch that comes once the stage is gone, or once another page is on screen, changes nothing
 * ({@link selectVariant}).
 *
 * The stage calls it while it renders.
 *
 * @param variantIds - The ids of the stage's variants, the default first.
 * @returns The id of the variant shown (`undefined` without variants), and the function that shows another.
 *
 * @example
 * ```ts
 * const [selectedId, select] = useSelectedVariant(['drawer--overlay', 'drawer--push'])
 * ```
 */
export function useSelectedVariant(
  variantIds: readonly string[],
): readonly [string | undefined, (variantId: string) => void] {
  const asked = useSyncExternalStore(
    (onChange) => subscribeToVariantAddress(window, onChange),
    () => askedVariantId(window),
    () => null,
  )
  // The path of the page the stage is on while it is mounted: a switch that runs later (a view transition's update
  // comes a moment after the press) changes nothing once the stage or its page is gone
  const stagePath = useRef<string | null>(null)
  useEffect(() => {
    stagePath.current = pagePath(window)
    return (): void => {
      stagePath.current = null
    }
  }, [])
  useEffect(() => {
    // Normalize an address that explicitly names a variant this entry does not have
    if (stagePath.current !== null) {
      replaceUnknownVariantAddress(window, variantIds, stagePath.current)
    }
  }, [asked, variantIds])
  // The stage changes the address behind the router's back: links to a place on this page, and moves through history
  // that stay on it, must still stay on it
  useEffect(() => keepSamePageLinksInPlace(window), [])
  useEffect(() => keepSamePageHistoryInPlace(window), [])
  return [
    selectedVariantId(asked, variantIds),
    (variantId): void => {
      // The stage is gone: what it was asked for went with it
      if (stagePath.current === null) {
        return
      }
      selectVariant(window, variantId, stagePath.current)
    },
  ]
}

/**
 * Measures an element's width and follows it as the window is resized, so that the stage's scale follows its own
 * width.
 *
 * The stage calls it while it renders and attaches the returned ref to its view.
 *
 * @returns The ref callback to attach, and the width in CSS pixels (`null` until measured).
 *
 * @example
 * ```tsx
 * const [measure, widthPx] = useElementWidth()
 * <div ref={measure} />
 * ```
 */
export function useElementWidth(): readonly [
  (element: HTMLElement | null) => () => void,
  number | null,
] {
  const [widthPx, setWidthPx] = useState<number | null>(null)
  // Made once, so that React attaches the ref once rather than on every render
  const [measure] = useState(
    () =>
      (element: HTMLElement | null): (() => void) => {
        const observer = new ResizeObserver((entries) => {
          // One element is observed, so the last entry is its latest size
          const entry = entries.at(-1)
          // A report with no entry has no size to take, so the width stays as it was
          if (entry) {
            setWidthPx(entry.contentRect.width)
          }
        })
        // React hands the element when it attaches the ref
        if (element) {
          observer.observe(element)
        }
        return (): void => {
          observer.disconnect()
        }
      },
  )
  return [measure, widthPx]
}

/**
 * The tabs of a track, each by its place from the start of the track's content (scrolled or not). A tab with no box
 * (one the page does not draw) is neither in sight nor out of it, so it is left out.
 */
function tabBoxesOf(track: HTMLElement): TabBox[] {
  const trackLeft = track.getBoundingClientRect().left
  return [...track.querySelectorAll<HTMLElement>('[role="tab"]')]
    .map((tab) => tab.getBoundingClientRect())
    .filter((box) => box.width > 0)
    .map((box) => ({
      left: box.left - trackLeft + track.scrollLeft,
      width: box.width,
    }))
}

/** What {@link useScrollingTabs} gives the tab list. */
interface ScrollingTabs {
  /** The number each step shows: the last count above 0 of its side, so that a step that is going keeps its number. */
  readonly counts: TabsOutOfSight
  /** Takes the track one page towards a side, as a press on that side's step does. */
  readonly step: (side: TabSide) => void
}

/**
 * Keeps a track of tabs that scrolls sideways honest about it: it marks on the track which sides hold tabs out of sight
 * (`data-more-before`, `data-more-after`, which the page's CSS draws as a fade and a step), counts them for the steps,
 * lets a wheel that runs up and down move the row, and brings the tab of the variant on the stage into view whenever
 * that variant changes, whether by the address, a press or a key.
 *
 * The stage's tab list calls it while it renders. The marks are set on the element itself and not held in state: they
 * follow the scroll position, which changes many times a second, and nothing React draws depends on them. The counts
 * are state that changes only when a count does. A track whose tabs all fit is marked on neither side.
 *
 * @param track - The ref of the track, a scroll box whose children are the tabs.
 * @param selectedId - The id of the variant on the stage, whose tab is `[data-variant-tab]`.
 * @returns The counts the steps show, and what a press on a step does.
 *
 * @example
 * ```tsx
 * const tabList = useRef<HTMLDivElement>(null)
 * const { counts, step } = useScrollingTabs(tabList, selected.id)
 * ```
 */
export function useScrollingTabs(
  track: RefObject<HTMLElement | null>,
  selectedId: string,
): ScrollingTabs {
  const [counts, setCounts] = useState<TabsOutOfSight>({
    before: 0,
    after: 0,
  })
  // The marks follow the scroll position and the track's own width, which a turn of the phone changes
  useEffect(() => {
    const element = track.current
    // The ref is empty before the tab list is on the page
    if (element === null) {
      return undefined
    }
    const mark = (): void => {
      const outOfSight = tabsOutOfSight(element, tabBoxesOf(element))
      element.toggleAttribute('data-more-before', outOfSight.before > 0)
      element.toggleAttribute('data-more-after', outOfSight.after > 0)
      setCounts((shown) => {
        const before = outOfSight.before > 0 ? outOfSight.before : shown.before
        const after = outOfSight.after > 0 ? outOfSight.after : shown.after
        // A count that says what was shown changes nothing: not even a render
        return before === shown.before && after === shown.after
          ? shown
          : { before, after }
      })
      // A step that has just gone (the end was reached) takes no focus with it: the selected tab has it
      const stepWithFocus =
        document.activeElement?.getAttribute('data-tab-step')
      const isStepWithFocusGone =
        (stepWithFocus === 'before' && outOfSight.before === 0) ||
        (stepWithFocus === 'after' && outOfSight.after === 0)
      // The focus goes to the tab the reader is on, or, when that tab is out of sight, to the step that takes them back
      if (isStepWithFocusGone) {
        const selectedTab = element.querySelector<HTMLElement>(
          '[aria-selected="true"]',
        )
        const goneSide = stepWithFocus === 'before' ? 'before' : 'after'
        const otherSide = goneSide === 'before' ? 'after' : 'before'
        const selectedBox = selectedTab?.getBoundingClientRect()
        const handOver =
          selectedBox === undefined
            ? 'selected-tab'
            : focusAfterStepGone(
                element,
                {
                  left:
                    selectedBox.left -
                    element.getBoundingClientRect().left +
                    element.scrollLeft,
                  width: selectedBox.width,
                },
                {
                  before: outOfSight.before > 0,
                  after: outOfSight.after > 0,
                },
                goneSide,
              )
        // The step at the other end is a sibling of the track, inside the capsule that frames both
        const target =
          handOver === 'other-step'
            ? element.parentElement?.querySelector<HTMLElement>(
                `[data-tab-step="${otherSide}"]`,
              )
            : selectedTab
        target?.focus({ preventScroll: true })
      }
    }
    // A wheel that runs up and down moves the row sideways while it can; at an end the page scrolls on
    const onWheel = (event: WheelEvent): void => {
      // A pinch (the browser sends it as a wheel with the control key) is the page's zoom
      if (event.ctrlKey) {
        return
      }
      const left = scrollLeftAfterWheel(element, event)
      // The row cannot move that way, or the wheel runs along it: the browser does what it does
      if (left === null) {
        return
      }
      event.preventDefault()
      element.scrollTo({ left, behavior: 'instant' })
    }
    mark()
    element.addEventListener('scroll', mark, { passive: true })
    // Not passive: a wheel that moves the row must keep the page from moving too
    element.addEventListener('wheel', onWheel, { passive: false })
    const observer = new ResizeObserver(mark)
    observer.observe(element)
    return (): void => {
      element.removeEventListener('scroll', mark)
      element.removeEventListener('wheel', onWheel)
      observer.disconnect()
    }
  }, [track])
  // The variant on the stage is in view: its tab may lie past the edge of the track
  useEffect(() => {
    const element = track.current
    const tab = element?.querySelector<HTMLElement>(
      `[data-variant-tab="${selectedId}"]`,
    )
    // Without a tab list or a tab for the variant there is nothing to bring into view
    if (!element || !tab) {
      return
    }
    const trackBox = element.getBoundingClientRect()
    const tabBox = tab.getBoundingClientRect()
    const left = scrollLeftToReveal(element, {
      left: tabBox.left - trackBox.left + element.scrollLeft,
      width: tabBox.width,
    })
    // A tab in view leaves the track where it is
    if (left !== element.scrollLeft) {
      element.scrollTo({ left })
    }
  }, [track, selectedId])
  const step = (side: TabSide): void => {
    const element = track.current
    // The ref is empty before the tab list is on the page
    if (element === null) {
      return
    }
    element.scrollTo({
      left: scrollLeftForStep(element, tabBoxesOf(element), side),
    })
  }
  return { counts, step }
}
