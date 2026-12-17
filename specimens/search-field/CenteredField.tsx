import { useId, useState } from 'react'
import type { ReactElement, SyntheticEvent } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  BACKDROP_CLASS,
  BACKDROP_SHAPE_CLASS,
  BLUR_CLASS,
  CONTENT_CLASS,
  FIELD_FRAME_CLASS,
  HINT_CLASS,
  HINT_FACE_CLASS,
  HINT_SLOT_CLASS,
  INPUT_CLASS,
  PAGE_CLASS,
  RESULT_LIST_CLASS,
  RESULT_ROW_CLASS,
  RESULT_SECTION_CLASS,
  STAGE_CLASS,
  STATUS_CLASS,
} from './centered-class-names.ts'
import { CenteredStateKey } from './CenteredStateKey.tsx'
import { matchPages, resultsSentence } from './search-model.ts'

/** What the field holds when the specimen starts open: a word begun, so that the hint shows ready. */
const OPEN_QUERY = 'soil'

/**
 * Search field, Centred field with an Enter hint: a home screen whose backdrop is blurred and tinted, so that the one
 * input is the only sharp thing on it. The right end of the field carries a key cap that names Enter and is also the
 * submit button, so the keyboard path is written on the control: dim while the field is empty, ready once it holds text.
 * Enter and a press on the hint both submit, and a line under the field says how many pages matched, in a live region.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `search-field--centered-enter-hint`. It starts with a word typed and the hint ready, or with an empty field.
 *
 * @param props - The state the specimen starts in.
 * @returns The page with the stage, the field and the key of states.
 *
 * @example
 * ```tsx
 * <CenteredField initialState="open" />
 * ```
 */
export default function CenteredField({
  initialState,
}: SpecimenProps): ReactElement {
  const [query, setQuery] = useState(initialState === 'open' ? OPEN_QUERY : '')
  const [submitted, setSubmitted] = useState<string | null>(null)
  const inputId = useId()
  const isEmpty = query.trim() === ''
  const onSubmit = (event: SyntheticEvent): void => {
    event.preventDefault()
    setSubmitted(query.trim())
  }
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <h1 className="sr-only">Plinthwren home</h1>
        <div className={STAGE_CLASS}>
          <div aria-hidden="true" className={BACKDROP_CLASS}>
            <span
              className={`${BACKDROP_SHAPE_CLASS} top-4 left-[12%] h-9 w-[76%]`}
            />
            <span
              className={`${BACKDROP_SHAPE_CLASS} top-40 left-[28%] h-6 w-[44%]`}
            />
            <span
              className={`${BACKDROP_SHAPE_CLASS} top-52 left-[36%] h-4 w-[28%]`}
            />
          </div>
          <div aria-hidden="true" className={BLUR_CLASS} />
          <div className={CONTENT_CLASS}>
            <form
              className={FIELD_FRAME_CLASS}
              onSubmit={onSubmit}
              role="search"
            >
              <label className="sr-only" htmlFor={inputId}>
                Search the notebook
              </label>
              <input
                autoComplete="off"
                className={INPUT_CLASS}
                data-specimen-start=""
                id={inputId}
                onChange={(event) => {
                  setQuery(event.target.value)
                }}
                placeholder="Search the notebook"
                type="search"
                value={query}
              />
              <div className={HINT_SLOT_CLASS}>
                <button
                  aria-disabled={isEmpty}
                  aria-label="Enter, run the search"
                  className={HINT_CLASS}
                  type="submit"
                >
                  <span className={HINT_FACE_CLASS}>Enter</span>
                </button>
              </div>
            </form>
            <p className={STATUS_CLASS} role="status">
              {submitted === null ? '' : resultsSentence(submitted)}
            </p>
            {submitted === null || matchPages(submitted).length === 0 ? null : (
              <ul aria-label="Results" className={RESULT_LIST_CLASS}>
                {matchPages(submitted).map((page) => (
                  <li className={RESULT_ROW_CLASS} key={page.id}>
                    {page.title}
                    <span className={RESULT_SECTION_CLASS}>{page.section}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <CenteredStateKey />
      </div>
    </AppScreen>
  )
}
