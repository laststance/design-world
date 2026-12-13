import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import { holdInPlace } from '../summary-place.ts'

import {
  NEXT_BUTTON_WIDTH_CLASS,
  PAGE_BUTTON_CLASS,
  PAGE_LIST_CLASS,
  PAGE_SIZE_FIELD_CLASS,
  PAGER_CLASS,
  PAGER_RANGE_CLASS,
  PREVIOUS_BUTTON_WIDTH_CLASS,
  SELECT_CLASS,
} from './class-names.ts'
import { PAGE_SIZES } from './table-model.ts'
import type { PageSize } from './table-model.ts'

/** What {@link Pager} draws. */
interface PagerProps {
  /** The line that says which rows the page shows. */
  readonly rangeSentence: string
  readonly page: number
  readonly pageCount: number
  readonly pageSize: PageSize
  /** Called with the page a button leads to. */
  readonly onPage: (page: number) => void
  /** Called with the number of rows the select was changed to. */
  readonly onPageSize: (size: number) => void
}

/**
 * The foot of the table: the rows the page shows, the page size select, and a button for Previous, each page and Next.
 * The current page is marked with `aria-current="page"`. A button that leads nowhere (Previous on the first page) is
 * `aria-disabled` and stays a stop of the keyboard, so that the focus is not lost when the reader presses Next on the
 * last page.
 *
 * The specimen draws it under the table. A choice of more rows per page makes the table above it taller, and the page
 * follows the page size field back under the pointer ({@link holdInPlace}): 25 rows after 10 took it 720px down
 * (issue #930).
 *
 * @param props - The range, the page, the page size and the handlers.
 * @returns The pager.
 *
 * @example
 * ```tsx
 * <Pager onPage={() => {}} onPageSize={() => {}} page={1} pageCount={3} pageSize={10} rangeSentence="Showing 1 to 10 of 30 files" />
 * ```
 */
export function Pager({
  rangeSentence,
  page,
  pageCount,
  pageSize,
  onPage,
  onPageSize,
}: PagerProps): ReactElement {
  const pages = Array.from({ length: pageCount }, (_, index) => index + 1)
  return (
    <div className={PAGER_CLASS}>
      <p className={PAGER_RANGE_CLASS} data-page-range="">
        {rangeSentence}
      </p>
      <div className={PAGE_SIZE_FIELD_CLASS}>
        <label htmlFor="table-page-size">Rows per page</label>
        <select
          className={SELECT_CLASS}
          id="table-page-size"
          onChange={(event) => {
            holdInPlace(event.currentTarget)
            onPageSize(Number(event.target.value))
          }}
          value={pageSize}
        >
          {PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </div>
      <nav aria-label="Pagination">
        <ul className={PAGE_LIST_CLASS}>
          <li>
            <Button
              aria-disabled={page === 1 ? true : undefined}
              className={`${PAGE_BUTTON_CLASS} ${PREVIOUS_BUTTON_WIDTH_CLASS}`}
              onClick={() => {
                onPage(page - 1)
              }}
            >
              Previous
            </Button>
          </li>
          {pages.map((number) => (
            <li key={number}>
              <Button
                aria-current={number === page ? 'page' : undefined}
                aria-label={`Page ${String(number)}`}
                className={PAGE_BUTTON_CLASS}
                onClick={() => {
                  onPage(number)
                }}
              >
                {number}
              </Button>
            </li>
          ))}
          <li>
            <Button
              aria-disabled={page === pageCount ? true : undefined}
              className={`${PAGE_BUTTON_CLASS} ${NEXT_BUTTON_WIDTH_CLASS}`}
              onClick={() => {
                onPage(page + 1)
              }}
            >
              Next
            </Button>
          </li>
        </ul>
      </nav>
    </div>
  )
}
