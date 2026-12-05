import { Fragment, useId, useRef } from 'react'
import type { KeyboardEvent, MouseEvent, ReactElement, ReactNode } from 'react'

import {
  eventForKey,
  extendTypeahead,
  groupsOf,
  isTypeaheadKey,
  reduceListbox,
  typeaheadTarget,
} from './listbox-model.ts'
import type {
  ListboxEvent,
  ListboxMode,
  ListboxOption,
  ListboxState,
} from './listbox-model.ts'
import { useRovingRefs } from './use-roving-refs.ts'

/** What a listbox tells the drawing of one option: the three facts a look can follow. */
interface OptionFlags {
  /** Whether the option has the focus (the one Tab stops on). */
  readonly isFocused: boolean
  /** Whether the option is chosen. */
  readonly isSelected: boolean
  /** Whether the option can be focused but not chosen. */
  readonly isDisabled: boolean
}

/** What {@link ListboxView} draws. */
interface ListboxViewProps<Option extends ListboxOption> {
  /** The listbox's accessible name. */
  readonly label: string
  /** The options, in order; neighbours with the same group heading form a group. */
  readonly options: readonly Option[]
  /** How the list takes a choice. */
  readonly mode: ListboxMode
  /** Where the focus is and what is chosen. */
  readonly state: ListboxState
  /** Called with the new state after a key, a press or a typed letter. */
  readonly onStateChange: (next: ListboxState) => void
  /** Draws what stands inside an option's box. */
  readonly renderOption: (option: Option, flags: OptionFlags) => ReactNode
  /** The classes of the listbox's own box. */
  readonly listClassName: string
  /** The classes of each option's box; a look that follows `aria-selected`, `aria-disabled` or the focus is written in them. */
  readonly optionClassName: string
  /** The classes of a group's heading. */
  readonly groupLabelClassName: string
  /** The classes of a group's box. */
  readonly groupClassName: string
}

/**
 * A listbox of the WAI-ARIA kind: a list of options in which one or more are chosen, with one Tab stop and the arrow
 * keys moving the focus from option to option. It holds no state of its own: the parent owns where the focus is and what
 * is chosen, and this turns keys and presses into events of {@link reduceListbox} and puts the browser's focus where the
 * new state says. Typing letters jumps to the option that starts with them.
 *
 * The Listbox specimen draws its two lists with it, and the Action list specimen draws its two choice lists with it.
 *
 * @param props - The options, the mode, the state, the change handler and the looks.
 * @returns The listbox.
 *
 * @example
 * ```tsx
 * <ListboxView label="Sound" mode="single" options={sounds} state={state} onStateChange={setState} renderOption={(option) => option.label} listClassName="" optionClassName="" groupLabelClassName="" groupClassName="" />
 * ```
 */
export function ListboxView<Option extends ListboxOption>({
  label,
  options,
  mode,
  state,
  onStateChange,
  renderOption,
  listClassName,
  optionClassName,
  groupLabelClassName,
  groupClassName,
}: ListboxViewProps<Option>): ReactElement {
  const idPrefix = useId()
  const { register, focusItem } = useRovingRefs()
  // The word typeahead is building and when its last letter came
  const typed = useRef({ word: '', lastKeyAtMs: 0 })

  /** Applies an event, tells the parent and puts the browser's focus on the option the new state names. */
  function commit(event: ListboxEvent): void {
    const next = reduceListbox(options, mode, state, event)
    onStateChange(next)
    focusItem(next.focusedId)
  }

  /** Takes a key that is pressed on an option: a typed letter jumps, any other key is read by the model. */
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    // A letter, digit or sign adds to the word and jumps to the first option that starts with it
    if (isTypeaheadKey(event)) {
      typed.current = {
        word: extendTypeahead(
          typed.current.word,
          event.key,
          event.timeStamp - typed.current.lastKeyAtMs,
        ),
        lastKeyAtMs: event.timeStamp,
      }
      const targetId = typeaheadTarget(
        options,
        state.focusedId,
        typed.current.word,
      )
      // A word that no option starts with moves nothing
      if (targetId !== null) {
        event.preventDefault()
        commit({ type: 'focus', id: targetId })
      }
      return
    }
    const next = eventForKey(options, mode, state, {
      key: event.key,
      shiftKey: event.shiftKey,
      ctrlKey: event.ctrlKey || event.metaKey,
    })
    // A key the listbox does not take is left to the browser (Tab moves on)
    if (next !== null) {
      event.preventDefault()
      commit(next)
    }
  }

  /** Takes a press on an option: in a list of several choices it flips the option, or with Shift chooses a range. */
  function handlePress(id: string, event: MouseEvent<HTMLDivElement>): void {
    // In a list of one choice a press chooses
    if (mode !== 'multiple') {
      commit({ type: 'choose', id })
      return
    }
    commit(
      event.shiftKey
        ? { type: 'range', fromId: state.anchorId, toId: id, focusId: id }
        : { type: 'toggle', id },
    )
  }

  return (
    <div
      aria-label={label}
      aria-multiselectable={mode === 'multiple' ? true : undefined}
      className={listClassName}
      onKeyDown={handleKeyDown}
      role="listbox"
      // The list may scroll: Firefox would make it a Tab stop before its options, so it is taken out of the Tab order
      tabIndex={-1}
    >
      {groupsOf(options).map((group, groupIndex) => {
        const optionBoxes = group.options.map((option) => {
          const flags: OptionFlags = {
            isFocused: option.id === state.focusedId,
            isSelected: state.selectedIds.includes(option.id),
            isDisabled: option.isDisabled === true,
          }
          return (
            <div
              aria-disabled={flags.isDisabled ? true : undefined}
              aria-selected={flags.isSelected}
              className={optionClassName}
              id={`${idPrefix}-${option.id}`}
              key={option.id}
              onClick={(event) => {
                handlePress(option.id, event)
              }}
              ref={register(option.id)}
              role="option"
              tabIndex={flags.isFocused ? 0 : -1}
            >
              {renderOption(option, flags)}
            </div>
          )
        })
        // Options that stand in no group are drawn as they are
        const headingId = `${idPrefix}-group-${String(groupIndex)}`
        // Options that stand in no group are drawn as they are
        if (group.label === undefined) {
          return <Fragment key={headingId}>{optionBoxes}</Fragment>
        }
        return (
          <div
            aria-labelledby={headingId}
            className={groupClassName}
            key={headingId}
            role="group"
          >
            <div className={groupLabelClassName} id={headingId}>
              {group.label}
            </div>
            {optionBoxes}
          </div>
        )
      })}
    </div>
  )
}
