import type { Dispatch, ReactElement } from 'react'

import { ScreenIcon } from '../shared/screen-icons.tsx'

import {
  APP_CARD_CLASS,
  BANNER_BUTTON_CLASS,
  BANNER_CLASS,
  BANNER_FOLD_CLASS,
  BANNER_SHEET_CLASS,
  BANNER_SHEETS_CLASS,
  CARD_OPEN_CLASS,
  PANEL_CLASS,
  STAR_BUTTON_CLASS,
} from './launcher-class-names.ts'
import { APPS, FILES, PROJECTS } from './launcher-model.ts'
import type { LauncherAction, LauncherSection } from './launcher-model.ts'

/** What the sections take in common. */
interface SectionProps {
  /** What a press does. */
  readonly dispatch: Dispatch<LauncherAction>
}

/**
 * The heading of a section and its "View all" button, which only says what it would open.
 *
 * @param props - The heading's text, its id and the dispatcher.
 * @returns The heading row.
 */
function SectionHead({
  title,
  id,
  dispatch,
}: SectionProps & {
  readonly title: string
  readonly id: string
}): ReactElement {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-xl font-semibold text-neutral-950" id={id}>
        {title}
      </h2>
      <button
        aria-label={`View all of ${title}`}
        className="min-h-10 any-pointer-coarse:min-h-11 cursor-pointer rounded-lg px-3 text-sm font-medium text-neutral-900 hover:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 active:brightness-[0.82] motion-safe:transition-colors motion-safe:duration-150"
        onClick={() => {
          dispatch({
            type: 'announce',
            message: `The full list of ${title} would open here.`,
          })
        }}
        type="button"
      >
        View all
      </button>
    </div>
  )
}

/**
 * The welcome banner: a flat ink surface with a heading, a sentence, two buttons and three folded sheets drawn at its end.
 *
 * @param props - The dispatcher.
 * @returns The banner.
 *
 * @example
 * ```tsx
 * <Banner dispatch={dispatch} />
 * ```
 */
function Banner({ dispatch }: SectionProps): ReactElement {
  return (
    <section aria-labelledby="launcher-banner" className={BANNER_CLASS}>
      {/* The banner's own art: three folded sheets at its end, drawn with clip paths and no picture */}
      <div aria-hidden="true" className={BANNER_SHEETS_CLASS}>
        <span
          className={`${BANNER_SHEET_CLASS} top-4 left-2 -rotate-12 bg-amber-100`}
        >
          <span className={`${BANNER_FOLD_CLASS} bg-amber-300`} />
        </span>
        <span
          className={`${BANNER_SHEET_CLASS} top-8 left-20 rotate-3 bg-neutral-100`}
        >
          <span className={`${BANNER_FOLD_CLASS} bg-neutral-300`} />
        </span>
        <span
          className={`${BANNER_SHEET_CLASS} top-6 left-36 rotate-12 bg-sky-100`}
        >
          <span className={`${BANNER_FOLD_CLASS} bg-sky-300`} />
        </span>
      </div>
      <h2 className="max-w-md text-2xl font-bold" id="launcher-banner">
        Pick up where you left off
      </h2>
      <p className="mt-2 mb-4 max-w-md text-sm text-white/90">
        One home for the layout, drawing and film tools you use, and for the
        files they make.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          className={`${BANNER_BUTTON_CLASS} bg-white text-neutral-900 hover:bg-neutral-200`}
          onClick={() => {
            dispatch({
              type: 'announce',
              message: 'The plans would open here.',
            })
          }}
          type="button"
        >
          Explore plans
        </button>
        <button
          className={`${BANNER_BUTTON_CLASS} border border-white/80 text-white hover:bg-white/15`}
          onClick={() => {
            dispatch({
              type: 'announce',
              message: 'The tour would start here.',
            })
          }}
          type="button"
        >
          Take a tour
        </button>
      </div>
    </section>
  )
}

/** What {@link RecentApps} draws. */
interface RecentAppsProps extends SectionProps {
  /** The ids of the apps that are starred. */
  readonly starredIds: readonly string[]
}

/**
 * Recent apps: a row of cards, each with a tinted tile, a star toggle, the name, one line and a full-width Open button. A
 * card shows a ring under the pointer and while a control inside it has the keyboard. Open only says which app it would
 * start.
 *
 * @param props - The starred ids and the dispatcher.
 * @returns The section.
 *
 * @example
 * ```tsx
 * <RecentApps dispatch={dispatch} starredIds={[]} />
 * ```
 */
function RecentApps({ starredIds, dispatch }: RecentAppsProps): ReactElement {
  return (
    <section aria-labelledby="launcher-apps" className="min-w-0">
      <SectionHead dispatch={dispatch} id="launcher-apps" title="Recent apps" />
      <ul className="grid grid-cols-1 items-start gap-3 sm:grid-cols-3">
        {APPS.map((app) => (
          <li className={APP_CARD_CLASS} key={app.id}>
            <div className="flex items-start justify-between">
              <span
                aria-hidden="true"
                className={`grid size-12 place-items-center rounded-xl ${app.tint}`}
              >
                <ScreenIcon className="size-6" name={app.icon} />
              </span>
              <button
                aria-label={`Star ${app.name}`}
                aria-pressed={starredIds.includes(app.id)}
                className={STAR_BUTTON_CLASS}
                onClick={() => {
                  dispatch({ type: 'toggle-star', id: app.id })
                }}
                type="button"
              >
                <ScreenIcon
                  className="size-5"
                  isFilled={starredIds.includes(app.id)}
                  name="star"
                />
              </button>
            </div>
            <h3 className="text-base font-semibold text-neutral-950">
              {app.name}
            </h3>
            <p className="text-sm text-neutral-700">{app.blurb}</p>
            <button
              aria-label={`Open ${app.name}`}
              className={CARD_OPEN_CLASS}
              onClick={() => {
                dispatch({
                  type: 'announce',
                  message: `${app.name} would start here.`,
                })
              }}
              type="button"
            >
              Open
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * Recent files: one panel of rows, each with a drawn file tile, the name over the app and the time, the number of people
 * who share it and an Open button.
 *
 * @param props - The dispatcher.
 * @returns The section.
 *
 * @example
 * ```tsx
 * <RecentFiles dispatch={dispatch} />
 * ```
 */
function RecentFiles({ dispatch }: SectionProps): ReactElement {
  return (
    <section aria-labelledby="launcher-files" className="min-w-0">
      <SectionHead
        dispatch={dispatch}
        id="launcher-files"
        title="Recent files"
      />
      <ul className={`${PANEL_CLASS} flex flex-col`}>
        {FILES.map((file) => (
          <li
            className="flex items-center gap-3 border-b border-neutral-200 py-2 last:border-b-0"
            key={file.id}
          >
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-neutral-100 text-neutral-700"
            >
              <ScreenIcon className="size-5" name="file" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-semibold text-neutral-950">
                {file.name}
              </span>
              <span className="truncate text-xs text-neutral-700">
                {file.meta}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1 rounded-full border border-neutral-300 px-2 text-xs text-neutral-800">
              <ScreenIcon className="size-3.5" name="users" />
              {file.people}
            </span>
            <button
              aria-label={`Open ${file.name}`}
              className="min-h-10 any-pointer-coarse:min-h-11 shrink-0 cursor-pointer rounded-lg px-3 text-sm font-medium text-neutral-900 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 active:brightness-[0.82] motion-safe:transition-colors motion-safe:duration-150"
              onClick={() => {
                dispatch({
                  type: 'announce',
                  message: `${file.name} would open here.`,
                })
              }}
              type="button"
            >
              Open
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * Active projects: panels with the name, a due-date chip, one line and a drawn progress bar that its words also say.
 *
 * @param props - The dispatcher.
 * @returns The section.
 *
 * @example
 * ```tsx
 * <ActiveProjects dispatch={dispatch} />
 * ```
 */
function ActiveProjects({ dispatch }: SectionProps): ReactElement {
  return (
    <section aria-labelledby="launcher-projects" className="min-w-0">
      <SectionHead
        dispatch={dispatch}
        id="launcher-projects"
        title="Active projects"
      />
      <ul className="flex flex-col gap-3">
        {PROJECTS.map((project) => (
          <li className={PANEL_CLASS} key={project.id}>
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-semibold text-neutral-950">
                {project.name}
              </h3>
              <span className="shrink-0 rounded-full border border-neutral-300 px-2 text-xs text-neutral-800">
                {project.due}
              </span>
            </div>
            <p className="mt-1 text-sm text-neutral-700">{project.blurb}</p>
            <div
              aria-hidden="true"
              className="mt-3 h-2 rounded-full bg-neutral-200"
            >
              <div
                className="h-2 rounded-full bg-violet-700"
                style={{ width: `${String(project.percent)}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-neutral-700">
              {project.percent} per cent done
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * Draws the parts of the body that a tab shows, in the order they stand on the page. On Home the files and the projects
 * stand side by side from 1024 px.
 *
 * @param props - The parts to draw, the starred ids and the dispatcher.
 * @returns The body.
 *
 * @example
 * ```tsx
 * <LauncherBody dispatch={dispatch} sections={['apps']} starredIds={[]} />
 * ```
 */
export function LauncherBody({
  sections,
  starredIds,
  dispatch,
}: RecentAppsProps & {
  readonly sections: readonly LauncherSection[]
}): ReactElement {
  const isHome = sections.includes('files') && sections.includes('projects')
  return (
    <div className="flex flex-col gap-6">
      {sections.includes('banner') ? <Banner dispatch={dispatch} /> : null}
      {sections.includes('apps') ? (
        <RecentApps dispatch={dispatch} starredIds={starredIds} />
      ) : null}
      <div
        className={
          isHome
            ? 'grid items-start gap-6 lg:grid-cols-2'
            : 'flex flex-col gap-6'
        }
      >
        {sections.includes('files') ? (
          <RecentFiles dispatch={dispatch} />
        ) : null}
        {sections.includes('projects') ? (
          <ActiveProjects dispatch={dispatch} />
        ) : null}
      </div>
    </div>
  )
}
