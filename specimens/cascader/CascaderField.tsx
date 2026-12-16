import { Popover } from '@base-ui/react/popover'
import { useId, useRef } from 'react'
import type { ReactElement } from 'react'

import { PickerPage } from '../shared/PickerPage.tsx'
import { ChevronDownIcon } from '../shared/popup-icons.tsx'

import { FIELD_PLACEHOLDER, columnsOf, labelOfPath } from './cascader-model.ts'
import {
  DRILL_PANEL_CLASS,
  FIELD_CLASS,
  MESSAGE_CLASS,
  PANEL_CLASS,
  PLACEHOLDER_CLASS,
} from './class-names.ts'
import { ColumnList } from './ColumnList.tsx'
import { StateKey } from './StateKey.tsx'
import { useCascader } from './use-cascader.ts'

/** What {@link CascaderField} draws. */
interface CascaderFieldProps {
  /** How the panel lays the columns out. */
  readonly layout: 'columns' | 'drill'
  /** The `h1` of the page. */
  readonly title: string
  /** The sentence under the title. */
  readonly lead: string
}

/**
 * The cascader: a field that shows the chosen path, and a popover panel of columns that opens under it. A press on an
 * option with a next level opens the level; a press on an end point chooses it, closes the panel and writes the whole
 * path in the field. The panel opens again on the chosen path. Both variants of the specimen render it, each with its
 * own layout.
 *
 * @param props - The layout, the title and the sentence under it.
 * @returns The page with the field, its live message and the key of states.
 *
 * @example
 * ```tsx
 * <CascaderField layout="columns" lead="Choose a place." title="Delivery area" />
 * ```
 */
export function CascaderField({
  layout,
  title,
  lead,
}: CascaderFieldProps): ReactElement {
  const { state, dispatch } = useCascader()
  const labelId = useId()
  const valueId = useId()
  const popupRef = useRef<HTMLDivElement>(null)
  const columns = columnsOf(state.trail, state.loadedIds)
  const isEmpty = state.committed.length === 0
  return (
    <PickerPage lead={lead} title={title}>
      <section className="flex max-w-md flex-col gap-2">
        <span className="text-sm font-medium text-neutral-100" id={labelId}>
          Delivery area
        </span>
        <Popover.Root
          onOpenChange={(open) => {
            dispatch({ type: open ? 'open' : 'close' })
          }}
          open={state.isOpen}
        >
          <Popover.Trigger
            aria-labelledby={`${labelId} ${valueId}`}
            className={FIELD_CLASS}
          >
            <span
              className={isEmpty ? PLACEHOLDER_CLASS : undefined}
              id={valueId}
            >
              {isEmpty ? FIELD_PLACEHOLDER : labelOfPath(state.committed)}
            </span>
            <span aria-hidden="true" className="shrink-0 text-neutral-300">
              <ChevronDownIcon />
            </span>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner
              align="start"
              collisionPadding={8}
              sideOffset={6}
            >
              <Popover.Popup
                aria-label="Choose a place"
                className={
                  layout === 'columns' ? PANEL_CLASS : DRILL_PANEL_CLASS
                }
                data-specimen-overlay=""
                initialFocus={() =>
                  popupRef.current?.querySelector<HTMLElement>(
                    '[role="option"][tabindex="0"]',
                  ) ?? true
                }
                ref={popupRef}
              >
                <ColumnList
                  columns={columns}
                  dispatch={dispatch}
                  layout={layout}
                  state={state}
                />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
        <p className={MESSAGE_CLASS} role="status">
          {state.message}
        </p>
      </section>
      <StateKey layout={layout} />
    </PickerPage>
  )
}
