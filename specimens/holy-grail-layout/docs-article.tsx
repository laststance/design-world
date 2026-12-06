import type { Dispatch, ReactElement } from 'react'

import { ScreenIcon } from '../shared/screen-icons.tsx'

import {
  ARTICLE_CLASS,
  H2_CLASS,
  INLINE_CODE_CLASS,
  NOTE_CLASS,
  PARAGRAPH_CLASS,
  WARNING_CLASS,
} from './docs-class-names.ts'
import { OUTLINE_HEADINGS } from './docs-model.ts'
import type { DocsAction } from './docs-model.ts'

/** What {@link DocsArticle} draws. */
interface DocsArticleProps {
  /** What a press on an ancestor of the breadcrumb does. */
  readonly dispatch: Dispatch<DocsAction>
  /** What the last fake link said it would do. */
  readonly message: string
}

/** The ancestors of the page, as the breadcrumb names them. */
const ANCESTORS = ['Ledgers', 'Importing'] as const

/**
 * A piece of code inside a sentence.
 *
 * @param props - The code's words.
 * @returns The inline code.
 */
function Code({ children }: { readonly children: string }): ReactElement {
  return <code className={INLINE_CODE_CLASS}>{children}</code>
}

/**
 * The article of the middle column: a breadcrumb, a title, an introduction with two check-marked bullets, a quiet note, a
 * warning with an icon and a label in words, three headings that the outline lists, a drawn diagram and a line of code. It
 * stands at a reading width in the column the two side columns leave.
 *
 * The docs layout draws it inside the screen's one `main`.
 *
 * @param props - The dispatcher for the breadcrumb and the last fake link's words.
 * @returns The article.
 *
 * @example
 * ```tsx
 * <DocsArticle dispatch={dispatch} message="" />
 * ```
 */
export function DocsArticle({
  dispatch,
  message,
}: DocsArticleProps): ReactElement {
  return (
    <article className={ARTICLE_CLASS}>
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center text-sm text-slate-400">
          {ANCESTORS.map((ancestor) => (
            <li className="flex items-center" key={ancestor}>
              <a
                className="flex min-h-10 any-pointer-coarse:min-h-11 items-center rounded-lg px-1 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:brightness-[0.82] motion-safe:transition-colors motion-safe:duration-150"
                href={`#${ancestor.toLowerCase()}`}
                onClick={(event) => {
                  event.preventDefault()
                  dispatch({
                    type: 'announce',
                    message: `${ancestor} would open here.`,
                  })
                }}
              >
                {ancestor}
              </a>
              <ScreenIcon
                className="size-4 text-slate-500"
                name="chevron-right"
              />
            </li>
          ))}
          <li aria-current="page" className="px-1 text-slate-200">
            Adopting an existing ledger
          </li>
        </ol>
      </nav>
      <p
        aria-live="polite"
        className="min-h-5 text-xs text-amber-300"
        role="status"
      >
        {message}
      </p>
      <h1 className="mt-2 mb-5 text-4xl leading-tight font-semibold text-white">
        Adopting an existing ledger
      </h1>
      <p className={PARAGRAPH_CLASS}>
        Adopting is the step that tells Tallyfox to treat the entries that
        already exist as settled history. It fits a ledger that:
      </p>
      <ul className="my-4 flex flex-col gap-2">
        {[
          'was kept before you started using Tallyfox',
          'holds figures that must be kept, so it cannot be wiped and started again',
        ].map((item) => (
          <li
            className="flex items-start gap-3 text-base leading-7 text-slate-200"
            key={item}
          >
            <ScreenIcon
              className="mt-1.5 size-4 shrink-0 text-teal-300"
              name="check"
            />
            {item}
          </li>
        ))}
      </ul>
      <p className={PARAGRAPH_CLASS}>
        Adopting tells Tallyfox that one or more years are{' '}
        <strong className="font-semibold text-white">already closed</strong>.
        That keeps a first sync from posting the same entries a second time.
      </p>
      <div className={NOTE_CLASS} role="note">
        <strong className="font-semibold text-slate-100">Note:</strong> We
        assume a practice ledger can be wiped and filled again.
      </div>
      <p className={PARAGRAPH_CLASS}>
        Adopting is one step of moving a team over from another tool.
      </p>
      <div className={WARNING_CLASS} role="note">
        <p className="flex items-center gap-2 text-xs font-bold tracking-wide text-amber-300 uppercase">
          <ScreenIcon className="size-5" name="warning" />
          Warning
        </p>
        <p className="mt-2 text-base leading-7">
          This guide{' '}
          <strong className="font-semibold text-white">
            does not apply to a ledger kept in a shared sheet
          </strong>
          . Instead of <Code>tally mark</Code>, use <Code>tally copy</Code> for
          those.
        </p>
      </div>
      <h2 className={H2_CLASS} id={OUTLINE_HEADINGS[0]?.id}>
        {OUTLINE_HEADINGS[0]?.label}
      </h2>
      <p className={PARAGRAPH_CLASS}>
        When you add Tallyfox to a team that already keeps books, the first sync
        contains every entry needed to rebuild the books{' '}
        <strong className="font-semibold text-white">
          as they stood before Tallyfox
        </strong>
        . Without a mark, that sync would try to post them all again.
      </p>
      <div
        aria-label="The ledger, the mark and the new history"
        className="my-6 flex flex-col items-stretch gap-2 text-sm sm:flex-row sm:items-center"
        role="group"
      >
        <div className="flex-1 rounded-xl border border-white/15 bg-slate-900 px-4 py-3">
          <p className="font-semibold text-white">Existing ledger</p>
          <p className="text-slate-300">18 accounts, 340 entries</p>
        </div>
        <ScreenIcon
          className="size-5 shrink-0 self-center text-teal-300 max-sm:rotate-90"
          name="chevron-right"
        />
        <div className="flex-1 rounded-xl border border-teal-300/60 bg-teal-950/40 px-4 py-3">
          <p className="font-semibold text-teal-200">Mark</p>
          <p className="text-slate-300">Settled through entry 0042</p>
        </div>
        <ScreenIcon
          className="size-5 shrink-0 self-center text-teal-300 max-sm:rotate-90"
          name="chevron-right"
        />
        <div className="flex-1 rounded-xl border border-white/15 bg-slate-900 px-4 py-3">
          <p className="font-semibold text-white">New history</p>
          <p className="text-slate-300">Starts after the mark</p>
        </div>
      </div>
      <h2 className={H2_CLASS} id={OUTLINE_HEADINGS[1]?.id}>
        {OUTLINE_HEADINGS[1]?.label}
      </h2>
      <p className={PARAGRAPH_CLASS}>
        Run the mark once, from the folder that holds the ledger, and name the
        last entry that is settled:
      </p>
      <pre
        aria-label="The command"
        className="my-4 overflow-x-auto rounded-xl bg-slate-900 p-4 font-mono text-sm leading-6 text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        role="region"
        tabIndex={0}
      >
        <code>tally mark --through 0042</code>
      </pre>
      <p className={PARAGRAPH_CLASS}>
        The mark is kept with the ledger. A later import starts after it, so
        that no settled entry is posted twice.
      </p>
      <p className={PARAGRAPH_CLASS}>
        If a team keeps several ledgers, mark each one on its own. A mark never
        carries over from one ledger to another, so a ledger that was adopted
        last year still needs its own line today.
      </p>
      <h2 className={H2_CLASS} id={OUTLINE_HEADINGS[2]?.id}>
        {OUTLINE_HEADINGS[2]?.label}
      </h2>
      <p className={PARAGRAPH_CLASS}>
        Open the history and look for the mark. Every entry before it is read
        only, and the first entry after it is the first one that a sync posted.
        If the two do not meet, run the mark again with the right entry.
      </p>
      <ul className="my-4 flex flex-col gap-2">
        {[
          'every entry before the mark is read only',
          'the first entry after the mark is the first one a sync posted',
          'the totals of the two sides match the figures you adopted',
        ].map((item) => (
          <li
            className="flex items-start gap-3 text-base leading-7 text-slate-200"
            key={item}
          >
            <ScreenIcon
              className="mt-1.5 size-4 shrink-0 text-teal-300"
              name="check"
            />
            {item}
          </li>
        ))}
      </ul>
      <p className={PARAGRAPH_CLASS}>
        When all three hold, the ledger is adopted and the next import can run
        as it would on any other day.
      </p>
    </article>
  )
}
