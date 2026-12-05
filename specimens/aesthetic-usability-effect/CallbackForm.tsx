import { useId } from 'react'
import type { ReactElement } from 'react'

import {
  DAYS,
  DAY_PLACEHOLDER,
  FIELD_LABELS,
  ROUNDS,
  ROUND_LABELS,
  captionOf,
  parseDayChoice,
} from './aesthetic-usability-model.ts'
import type {
  AnswerChange,
  Answers,
  Build,
} from './aesthetic-usability-model.ts'
import {
  CAPTION_CLASS,
  PLAIN_BUILD_CLASSES,
  POLISHED_BUILD_CLASSES,
} from './class-names.ts'
import type { BuildClasses } from './class-names.ts'

/** The class list of each build. The markup does not change with the build, so only this table does. */
const CLASSES_OF_BUILD: Readonly<Record<Build, BuildClasses>> = {
  plain: PLAIN_BUILD_CLASSES,
  polished: POLISHED_BUILD_CLASSES,
}

/** What {@link CallbackForm} draws and reports. */
interface CallbackFormProps {
  /** Which build to draw: the words, the fields and their order are the same in both. */
  readonly build: Build
  /** What is in the form now. */
  readonly answers: Answers
  /** Called with each change of a field. */
  readonly onChange: (change: AnswerChange) => void
  /** Called when the reader sends the form, with the button or with Enter in a text field. */
  readonly onSend: () => void
}

/**
 * The made-up callback form, in one of two builds. Both builds hold the same four fields in the same order with the same
 * words: Your name, Phone number, Day, and a Round field with two options, First round and Second round, that nothing
 * explains (the flaw). Only the class lists differ, so the reader compares a look and not a different form. A caption
 * under it says which build it is.
 *
 * The stage draws it while a run is on. Nothing is checked before Send request, so a wrong or empty field is only a slip
 * that the result shows after the rating.
 *
 * @param props - The build, the answers, and the handlers for a change and for sending.
 * @returns The form with its caption.
 *
 * @example
 * ```tsx
 * <CallbackForm answers={answers} build="polished" onChange={handleChange} onSend={handleSend} />
 * ```
 */
export function CallbackForm({
  build,
  answers,
  onChange,
  onSend,
}: CallbackFormProps): ReactElement {
  const classes = CLASSES_OF_BUILD[build]
  const formId = useId()
  return (
    <figure
      className="m-0 flex min-w-0 flex-col items-start gap-2"
      data-aue-build={build}
    >
      <form
        aria-labelledby={`${formId}-title`}
        className={classes.card}
        noValidate
        onSubmit={(event) => {
          // The page decides what sending means, so the browser must not reload it
          event.preventDefault()
          onSend()
        }}
      >
        <h3 className={classes.title} id={`${formId}-title`}>
          Callback desk
        </h3>
        <div className={classes.fields}>
          <div className={classes.field}>
            <label className={classes.label} htmlFor={`${formId}-name`}>
              {FIELD_LABELS.name}
            </label>
            <input
              autoComplete="off"
              className={classes.input}
              data-focus-target="first-field"
              id={`${formId}-name`}
              maxLength={40}
              onChange={(event) => {
                onChange({ field: 'name', value: event.target.value })
              }}
              type="text"
              value={answers.name}
            />
          </div>
          <div className={classes.field}>
            <label className={classes.label} htmlFor={`${formId}-phone`}>
              {FIELD_LABELS.phone}
            </label>
            <input
              autoComplete="off"
              className={classes.input}
              id={`${formId}-phone`}
              inputMode="tel"
              maxLength={40}
              onChange={(event) => {
                onChange({ field: 'phone', value: event.target.value })
              }}
              type="text"
              value={answers.phone}
            />
          </div>
          <div className={classes.field}>
            <label className={classes.label} htmlFor={`${formId}-day`}>
              {FIELD_LABELS.day}
            </label>
            <select
              className={classes.select}
              id={`${formId}-day`}
              onChange={(event) => {
                onChange({
                  field: 'day',
                  value: parseDayChoice(event.target.value),
                })
              }}
              value={answers.day}
            >
              <option value="">{DAY_PLACEHOLDER}</option>
              {DAYS.map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
            </select>
          </div>
          <fieldset className={classes.fieldset}>
            <legend className={classes.legend}>{FIELD_LABELS.round}</legend>
            <div className={classes.options}>
              {ROUNDS.map((round) => (
                <label className={classes.option} key={round}>
                  <input
                    checked={answers.round === round}
                    className={classes.optionInput}
                    name={`${formId}-round`}
                    onChange={() => {
                      onChange({ field: 'round', value: round })
                    }}
                    type="radio"
                    value={round}
                  />
                  <span aria-hidden="true" className={classes.optionMark} />
                  <span>{ROUND_LABELS[round]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <button className={classes.submit} type="submit">
            Send request
          </button>
        </div>
      </form>
      <figcaption className={CAPTION_CLASS} data-aue-caption="">
        {captionOf(build)}
      </figcaption>
    </figure>
  )
}
