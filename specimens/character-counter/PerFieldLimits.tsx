import { Field } from '@base-ui/react/field'
import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  ERROR_ICON_CLASS,
  FIELD_ERROR_CLASS,
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/form-class-names.ts'
import { ErrorIcon } from '../shared/form-icons.tsx'
import { FormButton } from '../shared/FormButton.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'

import { COUNT_CLASS } from './class-names.ts'
import { countCharacters } from './counter-model.ts'
import {
  BOX_CLASS,
  BOX_WRAPPER_CLASS,
  CARD_CLASS,
  CARD_HEADING_CLASS,
  EXAMPLE_CLASS,
  FIELD_GRID_CLASS,
  HELD_COUNT_CLASS,
  HELD_ERROR_CLASS,
  HELD_HINT_CLASS,
  HINT_CLASS,
  LABEL_LINE_CLASS,
  REQUIRED_BADGE_CLASS,
  UNDER_ROW_CLASS,
} from './limits-class-names.ts'
import {
  heldWordsOf,
  initialLimitsState,
  limitErrorWords,
  limitsReducer,
  limitStatusOf,
  limitWords,
  LONG_VALUES,
  NAME_FIELDS,
  SHORT_VALUES,
} from './limits-model.ts'
import { LIMIT_STATES, LIMITS_STATES_INTRO } from './limits-states.tsx'

/**
 * Per-field limits: a made-up name tag with four boxes, each counting against a limit of its own. The two written names
 * hold 20 characters and the two said forms hold 40, and each box keeps a small example inside it above the value (a
 * caption, not a placeholder, so it stays when the box is filled). The count under each box reads used over maximum;
 * near the limit it says how many are left, and past it the box is marked invalid with an error line, though a paste is
 * never cut. A polite status line speaks only where a box crosses a threshold, naming the box, never on a key. Nothing is
 * saved or sent.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `character-counter--per-field-limits`. The state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the name tag, the buttons that fill it and the key of states.
 *
 * @example
 * ```tsx
 * <PerFieldLimits />
 * ```
 */
export default function PerFieldLimits(): ReactElement {
  const [state, dispatch] = useReducer(
    limitsReducer,
    undefined,
    initialLimitsState,
  )
  return (
    <AppScreen>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 md:px-8">
        <section aria-labelledby="tag-heading" className={CARD_CLASS}>
          <h1 className={CARD_HEADING_CLASS} id="tag-heading">
            Your name tag
          </h1>
          <div className={FIELD_GRID_CLASS}>
            {NAME_FIELDS.map((field, index) => {
              const text = state.values[field.id]
              const count = countCharacters(text)
              const status = limitStatusOf(count, field.limit)
              const isOver = status === 'over'
              const held = heldWordsOf(field)
              return (
                <Field.Root
                  className="grid gap-2"
                  invalid={isOver}
                  key={field.id}
                  name={field.id}
                >
                  <Field.Label className={LABEL_LINE_CLASS}>
                    <span className={REQUIRED_BADGE_CLASS}>Required</span>
                    <span>{field.label}</span>
                  </Field.Label>
                  <div className={BOX_WRAPPER_CLASS}>
                    {/* The example is a description of the box, so a screen reader reads it with the count */}
                    <Field.Description className={EXAMPLE_CLASS}>
                      {field.example}
                    </Field.Description>
                    <Field.Control
                      autoComplete="off"
                      className={BOX_CLASS}
                      data-specimen-start={index === 0 ? '' : undefined}
                      onValueChange={(next) => {
                        dispatch({ type: 'changed', id: field.id, text: next })
                      }}
                      required
                      value={text}
                    />
                  </div>
                  <div className={UNDER_ROW_CLASS}>
                    {/* The left column keeps the room of the hint and of the error that Overfill brings, whichever is taller: the hint stands in it at rest, and the error takes its place */}
                    <div className="grid">
                      <span
                        aria-hidden="true"
                        className={HELD_ERROR_CLASS}
                        data-held={held.error}
                      />
                      <span
                        aria-hidden="true"
                        className={HELD_HINT_CLASS}
                        data-held={field.hint}
                      />
                      {isOver ? (
                        <Field.Error
                          className={`${FIELD_ERROR_CLASS} col-start-1 row-start-1`}
                          match
                        >
                          <ErrorIcon className={ERROR_ICON_CLASS} />
                          <span>{limitErrorWords(count, field.limit)}</span>
                        </Field.Error>
                      ) : (
                        <p className={HINT_CLASS}>{field.hint}</p>
                      )}
                    </div>
                    {/* The count keeps the width of its overfilled words, so that the left column has one width in every state */}
                    <div className="grid justify-items-end">
                      <span
                        aria-hidden="true"
                        className={HELD_COUNT_CLASS}
                        data-held={held.count}
                      />
                      {/* The count describes the box: read when it takes focus, never announced on a key */}
                      <Field.Description
                        className={`${COUNT_CLASS[status]} col-start-1 row-start-1 whitespace-nowrap`}
                        data-counter={field.id}
                      >
                        {limitWords(count, field.limit)}
                      </Field.Description>
                    </div>
                  </div>
                </Field.Root>
              )
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2 max-[30rem]:[&>*]:grow">
            <FormButton
              onClick={() => {
                dispatch({ type: 'set-all', values: SHORT_VALUES })
              }}
              variant="secondary"
            >
              Fill the boxes
            </FormButton>
            <FormButton
              onClick={() => {
                dispatch({ type: 'set-all', values: LONG_VALUES })
              }}
              variant="secondary"
            >
              Overfill the boxes
            </FormButton>
            <FormButton
              onClick={() => {
                dispatch({
                  type: 'set-all',
                  values: initialLimitsState().values,
                })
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
        </section>
        <StateKeyList intro={LIMITS_STATES_INTRO} states={LIMIT_STATES} />
      </div>
    </AppScreen>
  )
}
