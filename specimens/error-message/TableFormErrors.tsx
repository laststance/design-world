import { useReducer, useRef } from 'react'
import type { ReactElement, SyntheticEvent } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/form-class-names.ts'
import { FormButton } from '../shared/FormButton.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'

import {
  ACTIONS_CLASS,
  CARD_CLASS,
  CARD_HEADING_CLASS,
  TABLE_CLASS,
} from './table-form-class-names.ts'
import {
  firstWrongPart,
  initialTableState,
  postcodeIsComplete,
  ROWS,
  tableReducer,
  validateAll,
} from './table-form-model.ts'
import { TABLE_STATES, TABLE_STATES_INTRO } from './table-form-states.tsx'
import { LookupButton, TableRow } from './TableRow.tsx'

/**
 * All errors at once, per part: a made-up membership form laid out as a table, with a grey label cell and a cell for the
 * boxes. A send that finds parts wrong reports every one of them at once and exactly: each wrong box takes a pink tint and
 * has its own sentence under the row, which names the part ("Enter part 2 of the postcode."), so a value split over several
 * boxes gets a message for the box that is wrong and none for the others. The tint is never the only sign: the sentence and
 * an icon go with it. The focus moves to the first wrong box, each sentence goes as its part is put right, and the lookup
 * button stays dim until the postcode is complete. Nothing is saved or sent.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `error-message--table-form-all-errors`. The state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the form and the key of states.
 *
 * @example
 * ```tsx
 * <TableFormErrors />
 * ```
 */
export default function TableFormErrors(): ReactElement {
  const [state, dispatch] = useReducer(
    tableReducer,
    undefined,
    initialTableState,
  )
  const formRef = useRef<HTMLFormElement>(null)

  const send = (event: SyntheticEvent<HTMLFormElement>): void => {
    event.preventDefault()
    dispatch({ type: 'send' })
    const firstWrong = firstWrongPart(validateAll(state.values))
    // A refused send puts the reader on the first box that is wrong
    if (firstWrong !== null) {
      formRef.current
        ?.querySelector<HTMLElement>(`[data-part="${firstWrong}"]`)
        ?.focus()
    }
  }

  return (
    <AppScreen>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 md:px-8">
        <form
          aria-labelledby="member-heading"
          className={CARD_CLASS}
          noValidate
          onSubmit={send}
          ref={formRef}
        >
          <h1 className={CARD_HEADING_CLASS} id="member-heading">
            Join the trail club
          </h1>
          <div className={TABLE_CLASS}>
            {ROWS.map((row) => (
              <TableRow
                aside={
                  row.id === 'postcode' ? (
                    <LookupButton
                      isReady={postcodeIsComplete(state.values)}
                      onLookup={() => {
                        dispatch({ type: 'lookup' })
                      }}
                    />
                  ) : undefined
                }
                errors={state.errors}
                id={row.id}
                isRequired={row.isRequired}
                key={row.id}
                label={row.label}
                onChange={(id, value) => {
                  dispatch({ type: 'changed', id, value })
                }}
                values={state.values}
              />
            ))}
          </div>
          <div className={ACTIONS_CLASS}>
            <FormButton
              scrollsByDesign="Send membership moves focus to the first wrong field above when validation fails"
              type="submit"
              variant="primary"
            >
              Send membership
            </FormButton>
            <FormButton
              onClick={() => {
                dispatch({ type: 'clear' })
              }}
              variant="secondary"
            >
              Clear
            </FormButton>
          </div>
          <p className={STATUS_LINE_CLASS}>
            <span className={STATUS_LABEL_CLASS}>Said aloud: </span>
            <span role="status">{state.announcement}</span>
          </p>
        </form>
        <StateKeyList intro={TABLE_STATES_INTRO} states={TABLE_STATES} />
      </div>
    </AppScreen>
  )
}
