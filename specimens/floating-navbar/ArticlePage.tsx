import type { ReactElement } from 'react'

import { COLUMN_CLASS } from './class-names.ts'

/** The paragraphs of the made-up post, written for this specimen. */
const PARAGRAPHS: readonly string[] = [
  'A build used to be something you started and waited for. With Cobble 3 it is something that keeps up with you: it compiles while you type, remembers what it has already done, and tells you which step cost the most time.',
  'We rebuilt the cache from the ground up. Two machines that build the same project now share the work, so a fresh checkout on a laptop starts from the output of the office server instead of from nothing.',
  'The report page is new too. It lists every step of the last build with its time beside it, and a step that got slower since yesterday is marked, so that the reason for a long build is never a guess.',
]

/**
 * The page the bar floats over: a made-up article with a tag, a title, a byline, a large picture drawn from shapes, a
 * few paragraphs, a drawn video frame and a download link. It is tall and bright in places on purpose: the reader
 * scrolls it under the bar to see the bar's ground at work.
 *
 * The specimen renders it under the bar.
 *
 * @returns The article.
 *
 * @example
 * ```tsx
 * <ArticlePage />
 * ```
 */
export function ArticlePage(): ReactElement {
  return (
    <article className={`${COLUMN_CLASS} scroll-mt-24 pt-12`} id="article">
      <span className="inline-block rounded-md bg-white/10 px-2.5 py-1 text-xs font-medium text-neutral-100">
        Company
      </span>
      <h1 className="mt-4 text-4xl leading-[1.1] font-medium tracking-tight text-balance text-white">
        Cobble 3 builds twice as fast, and tells you why
      </h1>
      <p className="mt-3 text-sm text-neutral-300">
        The Cobble team, <time dateTime="2026-03-03">3 March 2026</time>
      </p>
      <div
        aria-hidden="true"
        className="relative mt-8 aspect-video overflow-hidden rounded-2xl bg-gradient-to-br from-amber-200 via-rose-300 to-indigo-400"
      >
        <span className="absolute -top-10 -left-8 size-56 rounded-full bg-white/70" />
        <span className="absolute right-10 bottom-8 size-40 rounded-full bg-indigo-900/60" />
        <span className="absolute bottom-16 left-1/3 h-24 w-48 rounded-3xl bg-rose-500/70" />
      </div>
      {PARAGRAPHS.map((paragraph) => (
        <p
          className="mt-6 text-base leading-7 text-neutral-200"
          key={paragraph}
        >
          {paragraph}
        </p>
      ))}
      <div
        aria-hidden="true"
        className="relative mt-8 grid aspect-video place-items-center overflow-hidden rounded-2xl bg-gradient-to-tr from-teal-300 via-sky-300 to-sky-100"
      >
        <span className="grid size-16 place-items-center rounded-full bg-neutral-950/70">
          <svg className="size-7 fill-white" viewBox="0 0 24 24">
            <path d="M8 5.5v13l11-6.5z" />
          </svg>
        </span>
      </div>
      <a
        className="group mt-8 inline-flex h-12 min-w-44 cursor-pointer items-center justify-center rounded-lg bg-neutral-100 px-6 text-sm font-semibold text-neutral-950 hover:bg-white active:brightness-[.82] motion-safe:transition-[background-color,filter] motion-safe:duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        href="#article"
      >
        <span className="motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-active:scale-[.96]">
          Download for macOS
        </span>
      </a>
    </article>
  )
}
