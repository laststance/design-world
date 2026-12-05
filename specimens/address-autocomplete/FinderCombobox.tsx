import type { KeyboardEvent, ReactElement, Ref } from 'react'

import { optionIdOf } from './address-model.ts'
import type { AddressRecord } from './address-model.ts'
import {
  ANCHOR_CLASS,
  HINT_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  LISTBOX_CLASS,
  OPTION_CLASS,
  OPTION_DETAIL_CLASS,
  OPTION_TITLE_CLASS,
} from './class-names.ts'

/** The id of the list, which the input's `aria-controls` points at. */
const LISTBOX_ID = 'address-listbox'

/** The id of the sentence under the label, which the input takes as its description. */
const HINT_ID = 'address-hint'

/** The id of the input, which the label points at. */
const FINDER_INPUT_ID = 'address-finder'

/** What {@link FinderCombobox} draws. */
interface FinderComboboxProps {
  /** What the reader typed. */
  readonly query: string
  /** Whether the list of matches is open. */
  readonly isOpen: boolean
  /** The index of the highlighted match, or -1. */
  readonly activeIndex: number
  /** The matches the list shows. */
  readonly shown: readonly AddressRecord[]
  /** The label above the input. */
  readonly label: string
  /** Called with the new text on each change of the input. */
  readonly onQuery: (query: string) => void
  /** Called on each key down in the input. */
  readonly onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void
  /** Called when the focus leaves the input. */
  readonly onBlur: () => void
  /** Called with the index of the match the reader presses. */
  readonly onChoose: (index: number) => void
  /** The ref of the input, which the examples and the buttons focus. */
  readonly inputRef: Ref<HTMLInputElement>
}

/**
 * The finder's combobox, as the APG describes it: an input with the role `combobox` that keeps the focus, a list of
 * matches with the role `listbox`, and `aria-activedescendant` pointing at the highlighted match. The list is always in
 * the page and is hidden while shut, so that the input's `aria-controls` always points at something.
 *
 * The specimen draws it while the finder is searching.
 *
 * @param props - The text, the list's state, the matches and what each event reports.
 * @returns The label, the input and the list.
 *
 * @example
 * ```tsx
 * <FinderCombobox activeIndex={-1} inputRef={ref} isOpen={false} label="Find your address" onBlur={shut} onChoose={choose} onKeyDown={keys} onQuery={type} query="" shown={[]} />
 * ```
 */
export function FinderCombobox({
  query,
  isOpen,
  activeIndex,
  shown,
  label,
  onQuery,
  onKeyDown,
  onBlur,
  onChoose,
  inputRef,
}: FinderComboboxProps): ReactElement {
  const isListShown = isOpen && shown.length > 0
  return (
    <>
      <label className={LABEL_CLASS} htmlFor={FINDER_INPUT_ID}>
        {label}
      </label>
      <p className={HINT_CLASS} id={HINT_ID}>
        Type a postcode or a street. The finder starts at 3 characters.
      </p>
      <div className={ANCHOR_CLASS}>
        <input
          aria-activedescendant={
            isListShown && activeIndex >= 0
              ? optionIdOf(activeIndex)
              : undefined
          }
          aria-autocomplete="list"
          aria-controls={LISTBOX_ID}
          aria-describedby={HINT_ID}
          aria-expanded={isListShown}
          autoComplete="off"
          className={INPUT_CLASS}
          id={FINDER_INPUT_ID}
          onBlur={onBlur}
          onChange={(event) => {
            onQuery(event.currentTarget.value)
          }}
          onKeyDown={onKeyDown}
          ref={inputRef}
          role="combobox"
          spellCheck={false}
          type="text"
          value={query}
        />
        <ul
          aria-label="Matching addresses"
          className={LISTBOX_CLASS}
          hidden={!isListShown}
          id={LISTBOX_ID}
          role="listbox"
        >
          {shown.map((record, index) => (
            <li
              aria-selected={index === activeIndex}
              className={OPTION_CLASS}
              id={optionIdOf(index)}
              key={record.id}
              onClick={() => {
                onChoose(index)
              }}
              onMouseDown={(event) => {
                // The input keeps the focus, so that the list is still there when the click arrives
                event.preventDefault()
              }}
              role="option"
            >
              <span className={OPTION_TITLE_CLASS}>
                {record.line2 === ''
                  ? record.line1
                  : `${record.line1}, ${record.line2}`}
              </span>
              <span className={OPTION_DETAIL_CLASS}>
                {record.town} · {record.postcode}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}
