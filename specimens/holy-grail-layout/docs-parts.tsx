import { useEffect, useRef } from 'react'
import type { Dispatch, KeyboardEvent, ReactElement } from 'react'

import { holdHeight, releaseHeight } from '../shared/hold-height.ts'
import { ScreenIcon } from '../shared/screen-icons.tsx'

import {
  DOCS_HEADER_CLASS,
  FOLD_BUTTON_CLASS,
  KEY_HINT_CLASS,
  OUTLINE_CLASS,
  OUTLINE_LINK_CLASS,
  SEARCH_BUTTON_CLASS,
  SECTION_LINK_CLASS,
  TREE_CHILDREN_CLASS,
  TREE_CLASS,
  TREE_LABEL_CLASS,
  TREE_ROW_CLASS,
} from './docs-class-names.ts'
import {
  CURRENT_PAGE_ID,
  DOCS_SECTIONS,
  OUTLINE_HEADINGS,
} from './docs-model.ts'
import type { DocsAction, DocsEntry, DocsState } from './docs-model.ts'

/** What the three parts of this file take in common. */
interface DocsPartProps {
  /** What the docs layout remembers. */
  readonly state: DocsState
  /** What a press does. */
  readonly dispatch: Dispatch<DocsAction>
  /** What Escape does in an open panel. */
  readonly onEscape: (event: KeyboardEvent<HTMLElement>) => void
}

/** The sections of the header's pill, the second one marking the section that holds this page. */
const SECTION_LINKS = ['Start', 'Guides', 'Reference'] as const

/**
 * The header across the whole screen: the brand, three section links in a pill, and the search button with the key that
 * opens it. Below 896 px a bar under it holds two buttons that open the tree and the outline over the article. The
 * links and the search button are fakes: they say what they would open.
 *
 * The docs layout puts it at the top of the screen, outside the three columns.
 *
 * @param props - The state, the dispatcher and the Escape handler.
 * @returns The `header`.
 *
 * @example
 * ```tsx
 * <DocsHeader dispatch={dispatch} onEscape={putAway} state={state} />
 * ```
 */
export function DocsHeader({
  state,
  dispatch,
  onEscape,
}: DocsPartProps): ReactElement {
  return (
    <header className={DOCS_HEADER_CLASS} onKeyDown={onEscape}>
      <div className="flex h-14 items-center gap-3 px-4">
        <span
          aria-hidden="true"
          className="grid size-8 place-items-center rounded-lg bg-teal-300 text-sm font-bold text-slate-950"
        >
          P
        </span>
        <span className="text-base font-semibold text-white">
          Pennyquoll <span className="font-normal text-slate-400">docs</span>
        </span>
        <nav
          aria-label="Sections"
          className="ml-4 hidden gap-1 rounded-full bg-white/5 p-1 md:flex"
        >
          {SECTION_LINKS.map((label) => (
            <a
              aria-current={label === 'Guides' ? 'true' : undefined}
              className={SECTION_LINK_CLASS}
              href="#"
              key={label}
              onClick={(event) => {
                event.preventDefault()
                dispatch({
                  type: 'announce',
                  message: `${label} would open here.`,
                })
              }}
            >
              {label}
            </a>
          ))}
        </nav>
        <button
          className={SEARCH_BUTTON_CLASS}
          data-specimen-start=""
          onClick={() => {
            dispatch({ type: 'announce', message: 'Search would open here.' })
          }}
          type="button"
        >
          <ScreenIcon className="size-4" name="search" />
          <span className="max-sm:sr-only">Search</span>
          <span
            aria-hidden="true"
            className={`${KEY_HINT_CLASS} max-sm:hidden`}
          >
            /
          </span>
        </button>
      </div>
      <div className="flex gap-2 border-t border-white/10 px-3 py-2 min-[56rem]:hidden">
        <button
          aria-controls="docs-tree"
          aria-expanded={state.panel === 'tree'}
          className={FOLD_BUTTON_CLASS}
          onClick={() => {
            dispatch({ type: 'toggle-panel', panel: 'tree' })
          }}
          type="button"
        >
          Manual
          <ScreenIcon
            className="size-4"
            name={state.panel === 'tree' ? 'chevron-down' : 'chevron-right'}
          />
        </button>
        <button
          aria-controls="docs-outline"
          aria-expanded={state.panel === 'outline'}
          className={FOLD_BUTTON_CLASS}
          onClick={() => {
            dispatch({ type: 'toggle-panel', panel: 'outline' })
          }}
          type="button"
        >
          On this page
          <ScreenIcon
            className="size-4"
            name={state.panel === 'outline' ? 'chevron-down' : 'chevron-right'}
          />
        </button>
      </div>
    </header>
  )
}

/**
 * One entry of the tree: a page as a link whose current one says `aria-current="page"`, or a group as a button that says
 * whether its pages show, with the pages on a rule under it. A page's tag ("Preview") is words after its name.
 *
 * @param props - The entry, the state, the dispatcher, and what keeps the tree's room before a group folds or opens.
 * @returns The entry's list item.
 */
function TreeEntry({
  entry,
  state,
  dispatch,
  holdRoom,
}: {
  readonly entry: DocsEntry
  readonly state: DocsState
  readonly dispatch: Dispatch<DocsAction>
  readonly holdRoom: () => void
}): ReactElement {
  const isOpen = state.openGroupIds.includes(entry.id)
  // A group opens in place; a page is a link
  if (entry.pages !== undefined) {
    return (
      <li>
        <button
          aria-controls={`docs-pages-${entry.id}`}
          aria-expanded={isOpen}
          className={TREE_ROW_CLASS}
          onClick={() => {
            holdRoom()
            dispatch({ type: 'toggle-group', id: entry.id })
          }}
          type="button"
        >
          <ScreenIcon
            className="size-4 shrink-0 text-slate-400"
            name={isOpen ? 'chevron-down' : 'chevron-right'}
          />
          <span className="flex-1">{entry.label}</span>
        </button>
        <ul
          className={TREE_CHILDREN_CLASS}
          hidden={!isOpen}
          id={`docs-pages-${entry.id}`}
        >
          {entry.pages.map((page) => (
            <TreeEntry
              dispatch={dispatch}
              entry={page}
              holdRoom={holdRoom}
              key={page.id}
              state={state}
            />
          ))}
        </ul>
      </li>
    )
  }
  return (
    <li>
      <a
        aria-current={entry.id === CURRENT_PAGE_ID ? 'page' : undefined}
        className={TREE_ROW_CLASS}
        href="#"
        onClick={(event) => {
          event.preventDefault()
          dispatch({
            type: 'announce',
            message: `${entry.label} would open here.`,
          })
        }}
      >
        <span className="flex-1">{entry.label}</span>
        {entry.badge === undefined ? null : (
          <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs font-medium text-slate-200">
            {entry.badge}
          </span>
        )}
      </a>
    </li>
  )
}

/**
 * The tree at the start: the whole manual under small capital labels, its groups opening in place, the current page
 * coloured, heavier and marked by a bar. Below 896 px it is a panel over the article that the "Manual" button opens.
 *
 * A group that folds keeps the tree's room as empty space at its foot ({@link holdHeight}): the tree scrolled to its end
 * would otherwise lose its scroll, and the group's own row would drop from under the finger (108px in Firefox and
 * WebKit, which no scroll anchoring of the page puts back; `DESIGN.md`, "A press holds in every state of its specimen").
 * The room goes when the panel closes, so that the tree opens again on its own height. The box that keeps the room does
 * not shrink: a flex item with a `min-height` of its own loses the floor of its content, and the scrolling panel squeezed
 * it to the room it held and let the rows overflow it, so that a fold still took the scroll away.
 *
 * The docs layout puts it in the screen's first column.
 *
 * @param props - The state, the dispatcher and the Escape handler.
 * @returns The tree's `nav`.
 *
 * @example
 * ```tsx
 * <DocsTree dispatch={dispatch} onEscape={putAway} state={state} />
 * ```
 */
export function DocsTree({
  state,
  dispatch,
  onEscape,
}: DocsPartProps): ReactElement {
  const isOpen = state.panel === 'tree'
  const roomRef = useRef<HTMLDivElement>(null)
  // A closed panel lets the room it kept go
  useEffect(() => {
    // Only a panel that closed gives its room back
    if (!isOpen) {
      releaseHeight(roomRef.current)
    }
  }, [isOpen])
  const holdRoom = (): void => {
    holdHeight(roomRef.current)
  }
  return (
    <nav
      aria-label="Manual"
      className={`${isOpen ? 'flex' : 'max-[55.99rem]:hidden min-[56rem]:flex'} ${TREE_CLASS}`}
      data-open={isOpen ? '' : undefined}
      data-specimen-overlay=""
      id="docs-tree"
      onKeyDown={onEscape}
      // The tree scrolls, and Firefox makes a box that scrolls a Tab stop of its own before the links in it: the links
      // are the stops (#1102)
      tabIndex={-1}
    >
      <div className="flex shrink-0 flex-col gap-0.5" ref={roomRef}>
        {DOCS_SECTIONS.map((section) => (
          <div key={section.id}>
            <p className={TREE_LABEL_CLASS} id={`docs-label-${section.id}`}>
              {section.label}
            </p>
            <ul
              aria-labelledby={`docs-label-${section.id}`}
              className="flex flex-col gap-0.5"
            >
              {section.entries.map((entry) => (
                <TreeEntry
                  dispatch={dispatch}
                  entry={entry}
                  holdRoom={holdRoom}
                  key={entry.id}
                  state={state}
                />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  )
}

/** What {@link DocsOutline} draws, besides the parts every part takes. */
interface DocsOutlineProps extends DocsPartProps {
  /** What a press on a heading's link does: it scrolls the article to that heading. */
  readonly onJump: (headingId: string) => void
}

/**
 * The outline at the end: this page's own headings only, the one being read coloured, heavier and marked by a bar.
 * Pressing one scrolls the article to its heading. Below 896 px it is a panel over the article that the "On this page"
 * button opens.
 *
 * The docs layout puts it in the screen's last column.
 *
 * @param props - The state, the dispatcher, the Escape handler and the jump handler.
 * @returns The outline's `nav`.
 *
 * @example
 * ```tsx
 * <DocsOutline dispatch={dispatch} onEscape={putAway} onJump={jump} state={state} />
 * ```
 */
export function DocsOutline({
  state,
  onEscape,
  onJump,
}: DocsOutlineProps): ReactElement {
  const isOpen = state.panel === 'outline'
  return (
    <nav
      aria-label="On this page"
      className={`${isOpen ? 'flex' : 'max-[55.99rem]:hidden min-[56rem]:flex'} ${OUTLINE_CLASS}`}
      data-open={isOpen ? '' : undefined}
      data-specimen-overlay=""
      id="docs-outline"
      onKeyDown={onEscape}
    >
      <p className="px-2 pb-1 text-xs font-semibold tracking-wide text-slate-400 uppercase">
        On this page
      </p>
      <ul className="flex flex-col gap-0.5">
        {OUTLINE_HEADINGS.map((heading) => (
          <li key={heading.id}>
            <a
              aria-current={
                state.headingId === heading.id ? 'location' : undefined
              }
              className={OUTLINE_LINK_CLASS}
              href={`#${heading.id}`}
              onClick={(event) => {
                event.preventDefault()
                onJump(heading.id)
              }}
            >
              {heading.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
