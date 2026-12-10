import { useRef } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import type { FirstScreenView, StageVariantView } from './first-screen-view.ts'
import { useScrollingTabs } from './stage-hooks.ts'
import { tabIndexAfterKey } from './tab-keys.ts'
import type { TabSide } from './tab-scroll.ts'

/** What {@link StageBar} shows and does. */
interface StageBarProps {
  readonly view: FirstScreenView
  readonly selected: StageVariantView
  /** Whether the view shows the accessibility tree instead of the picture. */
  readonly isTreeShown: boolean
  /** Whether the stage's frame is loading its specimen page: no observer of the page's sizes runs meanwhile (#542). */
  readonly isFrameLoading: boolean
  readonly onSelect: (variantId: string) => void
  readonly onToggleTree: () => void
}

/**
 * The stage's bar: the switch between the variants (a tab list that the arrow keys, Home and End move; a single
 * variant is named instead), the "Accessibility tree" button that swaps the picture for the variant's recorded
 * tree, "Open in a new tab" to the variant's own page and "All variants" to the page that lists every variant of the
 * site. Each variant's button and link are in the server's HTML; the page's CSS shows those of the variant on the stage,
 * and a variant with no recorded tree has no such button. The tools keep one place whatever the number of tabs: at the
 * bar's right from a stage 640px wide, in a row of their own under the tabs below it (`entry-page.css`).
 *
 * {@link Stage} renders it.
 *
 * @param props - The view, the variant on the stage, the tree's state and the two actions.
 * @returns The bar.
 *
 * @example
 * ```tsx
 * <StageBar isFrameLoading={false} isTreeShown={false} onSelect={select} onToggleTree={toggle} selected={selected} view={view} />
 * ```
 */
export function StageBar({
  view,
  selected,
  isTreeShown,
  isFrameLoading,
  onSelect,
  onToggleTree,
}: StageBarProps): ReactElement {
  return (
    <div className="stage-bar">
      {view.variants.length > 1 ? (
        <VariantTabs
          isFrameLoading={isFrameLoading}
          onSelect={onSelect}
          selected={selected}
          view={view}
        />
      ) : (
        <p
          className="stage-single"
          id={`${view.subjectId}-stage-tab-${selected.id}`}
        >
          {selected.title}
        </p>
      )}
      <div className="stage-tools">
        {view.variants
          // Only a variant whose tree is recorded has a tree to show
          .filter((variant) => variant.accessibilityTree !== null)
          .map((variant) => (
            <button
              aria-pressed={isTreeShown}
              className="stage-tool pill"
              data-variant-part={variant.id}
              key={variant.id}
              onClick={onToggleTree}
              type="button"
            >
              Accessibility tree
            </button>
          ))}
        {view.variants.map((variant) => (
          <a
            className="stage-tool pill"
            data-variant-part={variant.id}
            href={variant.specimenAddress}
            key={variant.id}
            rel="noopener"
            target="_blank"
          >
            Open in a new tab
          </a>
        ))}
        <AllVariantsLink address={view.allVariantsAddress} />
      </div>
    </div>
  )
}

/**
 * The link from the stage to the page that lists every variant of the site (the design review's D6: "reachable from the
 * stage of every entry by a link 'All variants ›'"). It is a square pill with a grid of four tiles at every width, named
 * "All variants" by its words, which assistive technology reads and a pointer that rests on it shows (`title`): a pill of
 * words would take a third row of tools on a phone, under the 560px its first screen keeps for the specimen, and 75px
 * from the tabs where the tools stand beside them (`entry-page.css`).
 *
 * {@link StageBar} renders it last in its tools.
 *
 * @param props - The address of the page of every variant.
 * @returns The link.
 */
function AllVariantsLink({
  address,
}: {
  readonly address: string
}): ReactElement {
  return (
    <a
      className="stage-tool stage-all-variants pill"
      href={address}
      title="All variants"
    >
      <svg
        aria-hidden="true"
        className="stage-all-variants-tiles"
        fill="currentColor"
        focusable="false"
        height="14"
        viewBox="0 0 14 14"
        width="14"
      >
        <rect height="6" rx="1.5" width="6" />
        <rect height="6" rx="1.5" width="6" x="8" />
        <rect height="6" rx="1.5" width="6" y="8" />
        <rect height="6" rx="1.5" width="6" x="8" y="8" />
      </svg>
      <span className="stage-all-variants-words">All variants</span>
    </a>
  )
}

/**
 * The variant switch: one tab per variant, the selected one in the tab order, the others reached with the arrow
 * keys (which select as they move), Home and End. Each tab's selected look comes from the page's CSS, which follows
 * the address from the first paint. Tabs that do not fit the stage's width stay in one row that scrolls inside its own
 * track ({@link useScrollingTabs} marks which side holds more and brings the selected tab into view).
 *
 * @param props - The view, the variant on the stage, whether its frame is loading and how to show another.
 * @returns The tab list.
 */
function VariantTabs({
  view,
  selected,
  isFrameLoading,
  onSelect,
}: Pick<
  StageBarProps,
  'view' | 'selected' | 'isFrameLoading' | 'onSelect'
>): ReactElement {
  const tabList = useRef<HTMLDivElement>(null)
  const { counts, step } = useScrollingTabs(
    tabList,
    selected.id,
    isFrameLoading,
  )

  const onKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ): void => {
    const nextIndex = tabIndexAfterKey(
      event.nativeEvent,
      index,
      view.variants.length,
    )
    const next = nextIndex === null ? undefined : view.variants[nextIndex]
    // Only the tab list's own keys move it; every other key, and every shortcut, keeps its meaning
    if (next === undefined) {
      return
    }
    event.preventDefault()
    onSelect(next.id)
    tabList.current
      ?.querySelector<HTMLButtonElement>(`[data-variant-tab="${next.id}"]`)
      ?.focus()
  }

  return (
    <div className="stage-tabs-frame">
      <div
        aria-label={`Variants of ${view.subjectTitle}`}
        className="stage-tabs"
        ref={tabList}
        role="tablist"
      >
        {view.variants.map((variant, index) => (
          <button
            aria-controls={`${view.subjectId}-stage-view`}
            aria-selected={variant.id === selected.id}
            className="stage-tab pill"
            data-variant-tab={variant.id}
            id={`${view.subjectId}-stage-tab-${variant.id}`}
            key={variant.id}
            onClick={() => {
              onSelect(variant.id)
            }}
            onKeyDown={(event) => {
              onKeyDown(event, index)
            }}
            aria-describedby={
              variant.choice === null
                ? undefined
                : `${view.subjectId}-stage-tab-${variant.id}-choice`
            }
            role="tab"
            // The inline head line selects the address's tab before this renders in the browser for the first time
            suppressHydrationWarning
            tabIndex={variant.id === selected.id ? 0 : -1}
            type="button"
          >
            {variant.title}
            <TrialChoiceMark
              choice={variant.choice}
              id={`${view.subjectId}-stage-tab-${variant.id}-choice`}
            />
          </button>
        ))}
      </div>
      <TabStep count={counts.before} onPress={step} side="before" />
      <TabStep count={counts.after} onPress={step} side="after" />
    </div>
  )
}

/**
 * What the tab of a variant kept from a trial says of the trial's choice (#479): the tab of the one the product chose
 * carries the word "Chosen", and every tab of a trial is described by its words for assistive technology ("Chosen in
 * the product", "Not chosen in the product", "No choice was recorded"), which the variant's Markdown copy and JSON file
 * say too. The mark is a word, not a colour, beside the variant's name, and the tab keeps that name alone.
 *
 * {@link VariantTabs} renders one in each tab.
 *
 * @param props - The variant's choice, or `null` for a variant from no trial, and the id that its tab names as its
 * description.
 * @returns The mark and the words of the description, or nothing for a variant from no trial.
 */
function TrialChoiceMark({
  choice,
  id,
}: {
  readonly choice: StageVariantView['choice']
  readonly id: string
}): ReactElement | null {
  // Only a variant kept from a trial was ever up for a choice
  if (choice === null) {
    return null
  }
  return (
    <>
      {choice === 'Chosen in the product' && (
        <span aria-hidden="true" className="stage-tab-chosen">
          Chosen
        </span>
      )}
      <span hidden id={id}>
        {choice}
      </span>
    </>
  )
}

/**
 * The step at one end of the tab track: a button, drawn only while that side holds tabs out of sight, that says how many
 * and takes the row a page towards them, so that a mouse, a finger and the keyboard can look at the other tabs without
 * switching the stage (the arrow keys of the tab list select as they move). It follows the tab list in the tab order.
 * The page's CSS shows it from the track's marks (`data-more-before`, `data-more-after`) and fades it in and out.
 *
 * {@link VariantTabs} renders one for each end.
 *
 * @param props - The side, the number of tabs out of sight on it and what a press does.
 * @returns The button.
 */
function TabStep({
  side,
  count,
  onPress,
}: {
  readonly side: TabSide
  readonly count: number
  readonly onPress: (side: TabSide) => void
}): ReactElement {
  const chevron = (
    <svg
      aria-hidden="true"
      fill="none"
      focusable="false"
      height="12"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
      viewBox="0 0 12 12"
      width="12"
    >
      <path
        d={side === 'before' ? 'M7.5 2 3.5 6 7.5 10' : 'M4.5 2 8.5 6 4.5 10'}
      />
    </svg>
  )
  return (
    <button
      aria-label={`Show ${String(count)} ${side === 'before' ? 'earlier' : 'later'} ${count === 1 ? 'variant' : 'variants'}`}
      className="stage-tabs-step pill"
      data-tab-step={side}
      onClick={() => {
        onPress(side)
      }}
      type="button"
    >
      {side === 'before' && chevron}
      <span data-numerals="">{count}</span>
      {side === 'after' && chevron}
    </button>
  )
}
