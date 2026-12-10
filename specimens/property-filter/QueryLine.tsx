import { Button } from '@base-ui/react/button'
import type { ReactElement, Ref } from 'react'

import {
  ACTION_BASE_CLASS,
  ACTION_CLASS,
  ERROR_CLASS,
  HINT_CLASS,
  HINT_CODE_CLASS,
  LINE_CLASS,
} from './class-names.ts'

/** What {@link QueryLine} draws. */
interface QueryLineProps {
  /** The line's text. */
  readonly value: string
  /** The sentence that says why the line cannot be read; `null` while it can. */
  readonly error: string | null
  /** The line's field, which the specimen focuses when a chip or the whole form is cleared. */
  readonly fieldRef: Ref<HTMLTextAreaElement>
  /** Called on every change of the text with the line's text and where the caret stands in it. */
  readonly onChange: (text: string, caret: number) => void
  /** Called with where the caret stands each time it moves, by a key, a press or a change of the text. */
  readonly onCaret: (caret: number) => void
  /** Called when the person leaves the line, or presses Enter in it. */
  readonly onLeave: () => void
  /** Called when "Try an example" is pressed. */
  readonly onExample: () => void
}

/**
 * The query line: the search written as one line of code that the form builds as it is filled in, and that the person
 * can edit to fill the form in turn. A line that cannot be read says why under the field and leaves the form as it
 * was: the sentence stands in the hint, a polite live region, so that a screen reader says it when it comes. Enter
 * does not add a line break: it writes the line in its canonical form.
 *
 * The specimen draws it above the applied filters. It is the control the stage focuses first.
 *
 * @param props - The line's text, its error and the handlers.
 * @returns The line's section.
 *
 * @example
 * ```tsx
 * <QueryLine error={null} fieldRef={ref} onChange={edit} onExample={fill} onLeave={leave} value="design -modal" />
 * ```
 */
export function QueryLine({
  value,
  error,
  fieldRef,
  onChange,
  onCaret,
  onLeave,
  onExample,
}: QueryLineProps): ReactElement {
  return (
    <section
      aria-labelledby="query-line-heading"
      className="flex flex-col gap-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          className="text-base font-semibold text-neutral-50"
          id="query-line-heading"
        >
          <label htmlFor="query-line">Query line</label>
        </h2>
        <Button
          className={`${ACTION_BASE_CLASS} ${ACTION_CLASS}`}
          onClick={onExample}
        >
          Try an example
        </Button>
      </div>
      <textarea
        aria-describedby="query-line-hint"
        aria-invalid={error !== null}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        className={LINE_CLASS}
        data-specimen-start=""
        id="query-line"
        onBlur={onLeave}
        onChange={(event) => {
          onChange(
            event.currentTarget.value,
            event.currentTarget.selectionStart,
          )
        }}
        onSelect={(event) => {
          onCaret(event.currentTarget.selectionStart)
        }}
        onKeyDown={(event) => {
          // Enter writes the line in its canonical form and adds no break to it
          if (event.key === 'Enter') {
            event.preventDefault()
            onLeave()
          }
        }}
        placeholder='design system "focus ring" (button OR link) -modal from:@ana since:2026-01-01'
        ref={fieldRef}
        rows={3}
        spellCheck={false}
        value={value}
      />
      <p aria-live="polite" className={HINT_CLASS} id="query-line-hint">
        Edit the line and the form follows. Words are all needed, a quoted
        phrase is kept whole, <code className={HINT_CODE_CLASS}>(a OR b)</code>{' '}
        wants one of them, <code className={HINT_CODE_CLASS}>-word</code> leaves
        a word out, <code className={HINT_CODE_CLASS}>#tag</code>,{' '}
        <code className={HINT_CODE_CLASS}>@name</code>,{' '}
        <code className={HINT_CODE_CLASS}>from:@name</code>,{' '}
        <code className={HINT_CODE_CLASS}>to:@name</code>,{' '}
        <code className={HINT_CODE_CLASS}>lang:en</code>,{' '}
        <code className={HINT_CODE_CLASS}>min-replies:5</code>,{' '}
        <code className={HINT_CODE_CLASS}>min-likes:20</code>,{' '}
        <code className={HINT_CODE_CLASS}>min-shares:3</code>,{' '}
        <code className={HINT_CODE_CLASS}>since:2026-01-01</code> and{' '}
        <code className={HINT_CODE_CLASS}>until:2026-06-30</code> are the rest.
        {error === null ? null : (
          <>
            {' '}
            <span className={`mt-2 block ${ERROR_CLASS}`} id="query-line-error">
              {`${error} The form keeps the last line that could be read.`}
            </span>
          </>
        )}
      </p>
    </section>
  )
}
