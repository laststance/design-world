import { useRef } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import type { FirstScreenView, StageVariantView } from './first-screen-view.ts'
import { useScrollingTabs } from './stage-hooks.ts'
import { tabIndexAfterKey } from './tab-keys.ts'

/** What {@link StageBar} shows and does. */
interface StageBarProps {
  readonly view: FirstScreenView
  readonly selected: StageVariantView
  /** Whether the view shows the accessibility tree instead of the picture. */
  readonly isTreeShown: boolean
  readonly onSelect: (variantId: string) => void
  readonly onToggleTree: () => void
}

/**
 * The stage's bar: the switch between the variants (a tab list that the arrow keys, Home and End move; a single
 * variant is named instead), the "Accessibility tree" button that swaps the picture for the variant's recorded
 * tree, and "Open in a new tab" to the variant's own page. Each variant's button and link are in the server's HTML;
 * the page's CSS shows those of the variant on the stage, and a variant with no recorded tree has no such button.
 *
 * {@link Stage} renders it.
 *
 * @param props - The view, the variant on the stage, the tree's state and the two actions.
 * @returns The bar.
 *
 * @example
 * ```tsx
 * <StageBar isTreeShown={false} onSelect={select} onToggleTree={toggle} selected={selected} view={view} />
 * ```
 */
export function StageBar({
  view,
  selected,
  isTreeShown,
  onSelect,
  onToggleTree,
}: StageBarProps): ReactElement {
  return (
    <div className="stage-bar">
      {view.variants.length > 1 ? (
        <VariantTabs onSelect={onSelect} selected={selected} view={view} />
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
      </div>
    </div>
  )
}

/**
 * The variant switch: one tab per variant, the selected one in the tab order, the others reached with the arrow
 * keys (which select as they move), Home and End. Each tab's selected look comes from the page's CSS, which follows
 * the address from the first paint. Tabs that do not fit the stage's width stay in one row that scrolls inside its own
 * track ({@link useScrollingTabs} marks which side holds more and brings the selected tab into view).
 *
 * @param props - The view, the variant on the stage and how to show another.
 * @returns The tab list.
 */
function VariantTabs({
  view,
  selected,
  onSelect,
}: Pick<StageBarProps, 'view' | 'selected' | 'onSelect'>): ReactElement {
  const tabList = useRef<HTMLDivElement>(null)
  useScrollingTabs(tabList, selected.id)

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
          role="tab"
          // The inline head line selects the address's tab before this renders in the browser for the first time
          suppressHydrationWarning
          tabIndex={variant.id === selected.id ? 0 : -1}
          type="button"
        >
          {variant.title}
        </button>
      ))}
    </div>
  )
}
