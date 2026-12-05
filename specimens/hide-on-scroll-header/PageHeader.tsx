import { Menu } from '@base-ui/react/menu'
import type { ReactElement, RefObject } from 'react'

import { CheckIcon, ChevronDownIcon } from '../shared/popup-icons.tsx'

import { SECTION_NAMES, sectionFrom } from './articles.ts'
import type { SectionName } from './articles.ts'
import {
  BRAND_CLASS,
  BRAND_MARK_CLASS,
  HEADER_CLASS,
  MENU_BUTTON_CLASS,
  MENU_CHECK_CLASS,
  MENU_ITEM_CLASS,
  MENU_POPUP_CLASS,
  MENU_POSITIONER_CLASS,
  SEARCH_FIELD_CLASS,
} from './class-names.ts'

/** What {@link PageHeader} draws. */
interface PageHeaderProps {
  /** The ref the hook follows focus on: it points at the header element. */
  readonly headerRef: RefObject<HTMLElement | null>
  /** Whether the header is on screen, which the header's `data-visible` carries for its slide. */
  readonly isVisible: boolean
  /** Whether the page is scrolled away from the top, which gives the header its shadow. */
  readonly isScrolled: boolean
  /** The element the open menu is drawn in, inside the specimen's landmark; `null` before it is on the screen. */
  readonly menuHost: HTMLElement | null
  /** What the search field holds. */
  readonly query: string
  /** Called with the words typed in the search field. */
  readonly onQueryChange: (query: string) => void
  /** The section the page shows now. */
  readonly section: SectionName
  /** Called with the section the person chose in the menu. */
  readonly onSectionChange: (section: SectionName) => void
  /** Called when the menu opens or closes, which pins the header while it is open. */
  readonly onMenuOpenChange: (isOpen: boolean) => void
}

/**
 * The made-up page's header: the name of the publication, a search field and a menu of sections. It sticks to the top of
 * the scroll container and slides out of it when the page says it is not visible. Every control of it is 44 px tall,
 * and none leaves the tab order while the header is away: Tab into it brings it back.
 *
 * The specimen draws it first inside the scroll container.
 *
 * @param props - The ref, the two flags the slide reads, the search words, the section and their handlers.
 * @returns The header.
 *
 * @example
 * ```tsx
 * <PageHeader headerRef={ref} isVisible isScrolled={false} menuHost={host} query="" onQueryChange={setQuery} section="Front page" onSectionChange={setSection} onMenuOpenChange={setOpen} />
 * ```
 */
export function PageHeader({
  headerRef,
  isVisible,
  isScrolled,
  menuHost,
  query,
  onQueryChange,
  section,
  onSectionChange,
  onMenuOpenChange,
}: PageHeaderProps): ReactElement {
  return (
    <header
      className={HEADER_CLASS}
      data-header=""
      data-scrolled={isScrolled}
      data-visible={isVisible}
      ref={headerRef}
    >
      <span className={BRAND_CLASS}>
        <span aria-hidden="true" className={BRAND_MARK_CLASS} />
        Marlow
      </span>
      <input
        aria-label="Search the almanac"
        autoComplete="off"
        className={SEARCH_FIELD_CLASS}
        onChange={(event) => {
          onQueryChange(event.target.value)
        }}
        placeholder="Search"
        type="search"
        value={query}
      />
      <Menu.Root onOpenChange={onMenuOpenChange}>
        <Menu.Trigger className={MENU_BUTTON_CLASS}>
          Sections
          <ChevronDownIcon />
        </Menu.Trigger>
        <Menu.Portal container={menuHost}>
          <Menu.Positioner
            align="end"
            className={MENU_POSITIONER_CLASS}
            sideOffset={8}
          >
            <Menu.Popup className={MENU_POPUP_CLASS} data-specimen-overlay="">
              <Menu.RadioGroup
                onValueChange={(value) => {
                  // The group hands its value over as any: only a section's name is taken
                  onSectionChange(sectionFrom(value, section))
                }}
                value={section}
              >
                {SECTION_NAMES.map((name) => (
                  <Menu.RadioItem
                    className={MENU_ITEM_CLASS}
                    closeOnClick
                    key={name}
                    value={name}
                  >
                    <span aria-hidden="true" className={MENU_CHECK_CLASS}>
                      <Menu.RadioItemIndicator>
                        <CheckIcon />
                      </Menu.RadioItemIndicator>
                    </span>
                    {name}
                  </Menu.RadioItem>
                ))}
              </Menu.RadioGroup>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </header>
  )
}
