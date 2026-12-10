import type { Dispatch, ReactElement } from 'react'

import { ScreenIcon } from '../shared/screen-icons.tsx'

import {
  CARD_BUTTON_CLASS,
  CARD_CLASS,
  CARD_TEXT_CLASS,
  CATEGORY_FACE_CLASS,
  PAGER_BUTTON_CLASS,
  RAIL_CLASS,
  RAIL_LIST_CLASS,
  TILE_CLASS,
  TILE_TINTS,
} from './catalogue-class-names.ts'
import { CATEGORIES } from './catalogue-model.ts'
import type { CatalogueAction, Connector } from './catalogue-model.ts'

/** What {@link CategoryRail} draws. */
interface CategoryRailProps {
  /** The id of the chosen category. */
  readonly categoryId: string
  /** What a choice does. */
  readonly dispatch: Dispatch<CatalogueAction>
}

/**
 * The rail of categories: a group of radio buttons, so that the arrow keys move the choice and exactly one category is
 * chosen. The chosen row is filled dark; the rest are plain words.
 *
 * The catalogue puts it at the start of the screen.
 *
 * @param props - The chosen category and the dispatcher.
 * @returns The rail's `nav`.
 *
 * @example
 * ```tsx
 * <CategoryRail categoryId="all" dispatch={dispatch} />
 * ```
 */
export function CategoryRail({
  categoryId,
  dispatch,
}: CategoryRailProps): ReactElement {
  return (
    <nav aria-label="Categories" className={RAIL_CLASS}>
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="sr-only md:not-sr-only md:px-3 md:pb-2 md:text-base md:font-semibold">
          Categories
        </legend>
        {/* The row of chips scrolls on a phone, and Firefox makes a scrolling box a Tab stop of its own that no reader needs: each chip takes the focus and the row scrolls to it */}
        <div className={RAIL_LIST_CLASS} tabIndex={-1}>
          {CATEGORIES.map((category) => (
            <label
              className="group relative block min-w-11 shrink-0 has-active:brightness-[0.82]"
              key={category.id}
            >
              <input
                checked={category.id === categoryId}
                className="peer absolute inset-0 size-full cursor-pointer opacity-0"
                name="category"
                onChange={() => {
                  dispatch({ type: 'category', id: category.id })
                }}
                type="radio"
                value={category.id}
              />
              <span className={CATEGORY_FACE_CLASS}>{category.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </nav>
  )
}

/** What {@link ConnectorCard} draws. */
interface ConnectorCardProps {
  /** The connector the card shows. */
  readonly item: Connector
  /** What pressing the card does: it is given the connector's id. */
  readonly onOpen: (id: string) => void
}

/**
 * One card: a tinted round tile, the name as a button whose box covers the whole card, and a description clamped to three
 * lines. The tile's tint and drawing tell the cards apart without pictures.
 *
 * The scroller draws twenty-four of them to a page.
 *
 * @param props - The connector and the press handler.
 * @returns The card's list item.
 *
 * @example
 * ```tsx
 * <ConnectorCard item={CONNECTORS[0]} onOpen={open} />
 * ```
 */
export function ConnectorCard({
  item,
  onOpen,
}: ConnectorCardProps): ReactElement {
  return (
    <li className={CARD_CLASS}>
      <span
        aria-hidden="true"
        className={`${TILE_CLASS} ${TILE_TINTS[item.tint] ?? ''}`}
      >
        <ScreenIcon className="size-5" name={item.icon} />
      </span>
      <button
        aria-describedby={`card-text-${item.id}`}
        className={CARD_BUTTON_CLASS}
        onClick={() => {
          onOpen(item.id)
        }}
        type="button"
      >
        {item.title}
      </button>
      <p className={CARD_TEXT_CLASS} id={`card-text-${item.id}`}>
        {item.description}
      </p>
    </li>
  )
}

/** What {@link Pager} draws. */
interface PagerProps {
  /** The page on screen. */
  readonly page: number
  /** How many pages there are. */
  readonly pageCount: number
  /** What a step does. */
  readonly dispatch: Dispatch<CatalogueAction>
}

/**
 * The pager pinned under the grid: Previous, "Page 2 of 5" and Next. A button with no page that way says
 * `aria-disabled` and stays a stop of the Tab path, so the focus never falls to the page when the first or the last page
 * is reached with it.
 *
 * The catalogue draws it under its scroller.
 *
 * @param props - The page, the page count and the dispatcher.
 * @returns The pager's `nav`.
 *
 * @example
 * ```tsx
 * <Pager dispatch={dispatch} page={1} pageCount={10} />
 * ```
 */
export function Pager({ page, pageCount, dispatch }: PagerProps): ReactElement {
  return (
    <nav
      aria-label="Pages"
      className="flex shrink-0 items-center justify-center gap-3 border-t border-neutral-200 bg-neutral-100 p-2"
    >
      <button
        aria-disabled={page <= 1}
        aria-label="Previous page"
        className={PAGER_BUTTON_CLASS}
        onClick={() => {
          dispatch({ type: 'step', by: -1 })
        }}
        type="button"
      >
        <ScreenIcon className="size-5" name="chevron-left" />
      </button>
      <p
        aria-live="polite"
        className="min-w-28 text-center text-sm font-medium text-neutral-900 tabular-nums"
      >
        Page {page} of {pageCount}
      </p>
      <button
        aria-disabled={page >= pageCount}
        aria-label="Next page"
        className={PAGER_BUTTON_CLASS}
        onClick={() => {
          dispatch({ type: 'step', by: 1 })
        }}
        type="button"
      >
        <ScreenIcon className="size-5" name="chevron-right" />
      </button>
    </nav>
  )
}
