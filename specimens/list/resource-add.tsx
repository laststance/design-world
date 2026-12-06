import { Popover } from '@base-ui/react/popover'
import { useState } from 'react'
import type { Dispatch, ReactElement } from 'react'

import { ScreenIcon } from '../shared/screen-icons.tsx'

import {
  ADD_POPOVER_CLASS,
  ICON_QUIET_BUTTON_CLASS,
  RESULT_ADD_CLASS,
  SOURCE_BUTTON_CLASS,
} from './resource-class-names.ts'
import type { ResourceAction } from './resource-model.ts'
import { SOURCES } from './resource-sources.ts'

/** What {@link AddPopover} draws. */
interface AddPopoverProps {
  /** The id of the section a result is added to. */
  readonly sectionId: string
  /** Where the popover is drawn: an element of the page's main area. */
  readonly popupHost: HTMLElement | null
  /** What an Add does. */
  readonly dispatch: Dispatch<ResourceAction>
}

/**
 * The Add resource button and its popover: a list of sources at the start and, at the end, what the chosen source offers,
 * each result with its own Add button. An added result says Added and goes quiet, so that it cannot be added twice. On a
 * phone the two parts stand one above the other.
 *
 * The page draws it in its header.
 *
 * @param props - The section a result goes to, where to draw the popover and the dispatcher.
 * @returns The button and its popover.
 *
 * @example
 * ```tsx
 * <AddPopover dispatch={dispatch} popupHost={host} sectionId="reading" />
 * ```
 */
export function AddPopover({
  sectionId,
  popupHost,
  dispatch,
}: AddPopoverProps): ReactElement {
  const [sourceId, setSourceId] = useState('open')
  const [addedIds, setAddedIds] = useState<readonly string[]>([])
  const source =
    SOURCES.find((candidate) => candidate.id === sourceId) ?? SOURCES[0]
  return (
    <Popover.Root>
      <Popover.Trigger className={ICON_QUIET_BUTTON_CLASS}>
        <ScreenIcon className="size-4" name="plus" />
        Add resource
      </Popover.Trigger>
      <Popover.Portal container={popupHost}>
        <Popover.Positioner align="end" className="z-40" sideOffset={6}>
          <Popover.Popup
            aria-label="Add a resource"
            className={ADD_POPOVER_CLASS}
            data-specimen-overlay=""
          >
            <ul
              aria-label="Sources"
              className="flex shrink-0 gap-1 overflow-x-auto border-b border-white/10 p-2 sm:w-44 sm:flex-col sm:border-r sm:border-b-0"
            >
              {SOURCES.map((candidate) => (
                <li key={candidate.id}>
                  <button
                    aria-pressed={candidate.id === sourceId}
                    className={SOURCE_BUTTON_CLASS}
                    onClick={() => {
                      setSourceId(candidate.id)
                    }}
                    type="button"
                  >
                    {candidate.label}
                  </button>
                </li>
              ))}
            </ul>
            <ul
              aria-label={`Results from ${source?.label ?? ''}`}
              className="flex min-h-40 flex-1 flex-col gap-1 p-2"
            >
              {source?.results.map((result) => {
                const isAdded = addedIds.includes(result.id)
                return (
                  <li
                    className="flex items-center gap-2 rounded-lg px-2"
                    key={result.id}
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-medium">
                        {result.title}
                      </span>
                      <span className="text-xs text-stone-400">
                        {result.kind}
                      </span>
                    </span>
                    <button
                      aria-disabled={isAdded}
                      aria-label={`${isAdded ? 'Added' : 'Add'} ${result.title}`}
                      className={RESULT_ADD_CLASS}
                      onClick={() => {
                        // A result that is added already is not added again
                        if (!isAdded) {
                          setAddedIds([...addedIds, result.id])
                          dispatch({
                            type: 'add',
                            sectionId,
                            title: result.title,
                            kind: result.kind,
                          })
                        }
                      }}
                      type="button"
                    >
                      {isAdded ? 'Added' : 'Add'}
                    </button>
                  </li>
                )
              })}
            </ul>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
