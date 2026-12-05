import { Select } from '@base-ui/react/select'
import { useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { CheckIcon, ChevronDownIcon } from '../shared/popup-icons.tsx'

import {
  CATEGORY_FIELD_CLASS,
  DOT_CLASS,
  DOT_SHAPE_CLASS,
  SELECT_ITEM_CLASS,
  SELECT_POPUP_CLASS,
  SELECT_SEPARATOR_CLASS,
} from './category-class-names.ts'
import { activeCategoryOf } from './category-model.ts'
import { PICKER_FOOTER_STATES } from './category-states.tsx'
import { CategoryManager } from './CategoryManager.tsx'
import { JournalPage, useCategories } from './CategoryParts.tsx'

/** The value of the footer row: it is never written to the selection, since the row opens the manager. */
const MANAGE_VALUE = '__manage__'

/**
 * Combobox, Picker footer: the journal's category control is a plain picker, a button that opens a list of the categories
 * with a check on the active one, and the list ends with a thin line and a last row, Manage categories…. Choosing a
 * category switches to it. Choosing the last row opens a manager dialog (never writing the row to the selection, so the
 * button keeps showing the real category) where a category can be created, renamed, given another colour or deleted after a
 * question that says its entries move to the default category. Escape closes the dialog and the focus returns to the picker.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `combobox--picker-footer`. The state a
 * specimen starts in makes no difference to the picker, so it takes no props.
 *
 * @returns The page with the journal, the picker, the manager and the key of states.
 *
 * @example
 * ```tsx
 * <PickerFooter />
 * ```
 */
export default function PickerFooter(): ReactElement {
  const { state, dispatch } = useCategories()
  const [isManaging, setIsManaging] = useState(false)
  // The element inside the main area that the picker's list is drawn into
  const [popupHost, setPopupHost] = useState<HTMLDivElement | null>(null)
  const active = activeCategoryOf(state)
  return (
    <AppScreen>
      <div className="contents" ref={setPopupHost}>
        <JournalPage
          control={
            <Select.Root
              onValueChange={(value) => {
                // The footer row opens the manager and changes nothing else
                if (value === MANAGE_VALUE) {
                  setIsManaging(true)
                  return
                }
                dispatch({ type: 'select', id: String(value) })
              }}
              value={state.activeId}
            >
              <Select.Trigger
                aria-label="Active category"
                className={`${CATEGORY_FIELD_CLASS} w-48 justify-between`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`${DOT_SHAPE_CLASS} ${DOT_CLASS[active.color]}`}
                  />
                  <span className="truncate">{active.name}</span>
                </span>
                <Select.Icon className="shrink-0 text-neutral-300">
                  <ChevronDownIcon />
                </Select.Icon>
              </Select.Trigger>
              <Select.Portal container={popupHost}>
                <Select.Positioner className="z-20 outline-none" sideOffset={6}>
                  <Select.Popup
                    className={SELECT_POPUP_CLASS}
                    data-specimen-overlay=""
                  >
                    <Select.List>
                      {state.categories.map((category) => (
                        <Select.Item
                          className={SELECT_ITEM_CLASS}
                          key={category.id}
                          value={category.id}
                        >
                          <span
                            aria-hidden="true"
                            className={`${DOT_SHAPE_CLASS} ${DOT_CLASS[category.color]}`}
                          />
                          <Select.ItemText>{category.name}</Select.ItemText>
                          <Select.ItemIndicator className="ml-auto">
                            <CheckIcon />
                          </Select.ItemIndicator>
                        </Select.Item>
                      ))}
                      <Select.Separator className={SELECT_SEPARATOR_CLASS} />
                      <Select.Item
                        className={`${SELECT_ITEM_CLASS} text-neutral-200`}
                        value={MANAGE_VALUE}
                      >
                        <Select.ItemText>Manage categories…</Select.ItemText>
                      </Select.Item>
                    </Select.List>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          }
          dispatch={dispatch}
          lead="Open the picker and choose Manage categories… to create, rename, recolour or delete a category in a dialog."
          state={state}
          states={PICKER_FOOTER_STATES}
          title="Daybook"
        >
          <CategoryManager
            dispatch={dispatch}
            isOpen={isManaging}
            onOpenChange={setIsManaging}
            state={state}
          />
        </JournalPage>
      </div>
    </AppScreen>
  )
}
