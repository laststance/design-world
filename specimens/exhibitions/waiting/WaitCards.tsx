import {
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from 'react'
import type { ReactElement, ReactNode, RefObject } from 'react'

import { CheckMark } from '../shared/CheckMark.tsx'
import { PANEL, PILL, SENTENCE } from '../shared/class-names.ts'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import { useWaitRun } from './use-wait-run.ts'
import type { WaitPhase } from './use-wait-run.ts'

/** What the cards show as the result of a wait: rows of a made-up report, with no person, product or place in them. */
const REPORT_ROWS = ['Week 1: 12 items', 'Week 2: 9 items', 'Week 3: 15 items']

/** What the skeleton card's status line says in each phase; every sentence also holds the line's room. */
const SKELETON_SAYS = {
  idle: 'Not started.',
  waiting: 'Waiting. Grey placeholders hold the places of the rows.',
  done: 'Done. The rows have replaced the placeholders.',
} as const

/** The rows of the list that a skeleton screen stands in for. */
const ORDER_ROWS = [
  { title: 'Order 1042', detail: '3 items, ready to ship' },
  { title: 'Order 1043', detail: '1 item, packing' },
  { title: 'Order 1044', detail: '5 items, waiting for stock' },
]

/** The tasks the optimistic card starts with. */
const FIRST_TASKS = ['Water the plants', 'Back up the notes']

/**
 * The room of the optimistic card's list, which never grows: three rows of 40px (16px of padding and a line of 24px) with
 * the 8px under each, and half a fourth row. A save that worked lengthens the list, and a list that grew moved every card
 * under it 43px (#1036); a longer list scrolls in its room instead, its newest task in view, and its edge cuts a row in
 * half, which says that more of the list lies past it.
 */
const TASK_LIST_ROOM = 'h-[164px]'

/** The stages of the card that reveals nested content: how far along the wait is when each part is ready. */
const STAGES = [
  { part: 'title', readyAt: 0.25 },
  { part: 'text', readyAt: 0.6 },
  { part: 'related', readyAt: 1 },
] as const

/** The id of one part of the page that the card reveals. */
type PartId = (typeof STAGES)[number]['part']

/** A placeholder bar: a grey block in the shape of a line of text. */
const BAR = 'h-3 rounded bg-[var(--line-2)]'

/** What a placeholder does while it shows: it pulses, and stands still where motion is not welcome. */
const PULSE = 'motion-safe:animate-pulse'

/** One value for each phase of a wait. */
interface ByPhase<Value> {
  readonly idle: Value
  readonly waiting: Value
  readonly done: Value
}

/**
 * Chooses what belongs to the phase a wait is in: the words for its live region, the picture it shows, the word on its
 * button. Every card says what each of its three phases holds in one place, and nothing is chosen by a chain of
 * conditions.
 *
 * @param phase - Where the wait is.
 * @param values - What each phase holds.
 * @returns What the phase holds.
 *
 * @example
 * ```ts
 * byPhase('done', { idle: 'Start', waiting: 'Start', done: 'Run again' }) // => 'Run again'
 * ```
 */
function byPhase<Value>(phase: WaitPhase, values: ByPhase<Value>): Value {
  return values[phase]
}

/** What every card of the piece has in common. */
interface WaitCardProps {
  /** The card's id, for the tests and the page's own marks. */
  readonly id: string
  /** The way to wait, by the name a source holds. */
  readonly name: string
  /** When this way to wait fits, in a sentence. */
  readonly fits: string
  /** Where the wait is, in words: the card's live region says it to a screen reader. */
  readonly status: string
  /**
   * Every sentence the status line can say: the line keeps the room of the longest at the width it has, so that the end
   * of a run, which shortens the line, moves no card under it (#975).
   */
  readonly sentences: readonly string[]
  /** The card's phase: `idle`, `waiting` or `done`. */
  readonly phase: WaitPhase
  readonly children: ReactNode
  /** The control that starts the wait. */
  readonly action: ReactNode
}

/**
 * The frame of one card: the name, what starts the wait, the picture of the wait, where the wait is in words, and when
 * this way to wait fits. What starts the wait stands above all that the wait brings, so that a press moves nothing under
 * the finger (#975), and the picture and the words keep one height through the run, so that nothing under the card
 * moves either (#1036).
 *
 * @param props - The card's words and its picture.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <WaitCard action={<button />} fits="…" id="spinner" name="Spinner" phase="idle" sentences={['Not started.']} status="Not started." />
 * ```
 */
function WaitCard({
  id,
  name,
  fits,
  status,
  sentences,
  phase,
  children,
  action,
}: WaitCardProps): ReactElement {
  return (
    <li
      className={`${PANEL} flex flex-col gap-3`}
      data-phase={phase}
      data-wait={id}
    >
      <p className="text-[18px] font-medium leading-snug text-[var(--fg)]">
        {name}
      </p>
      <div>{action}</div>
      <div className="min-h-[132px]">{children}</div>
      <div className="grid">
        <p className={`${SENTENCE} [grid-area:1/1]`} role="status">
          {status}
        </p>
        {/* Each sentence the line can say holds its room, unseen, in the line's one cell */}
        {sentences.map((sentence) => (
          <p
            aria-hidden="true"
            className={`${SENTENCE} invisible [grid-area:1/1]`}
            key={sentence}
          >
            {sentence}
          </p>
        ))}
      </div>
      <p className={SENTENCE}>
        <span className="font-medium text-[var(--fg)]">Fits when:</span> {fits}
      </p>
    </li>
  )
}

/**
 * The button that starts a wait: "Start" before it, nothing to press while it runs, "Run again" once it is over.
 *
 * @param props - What the button starts, where the wait is, and how to start it.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <StartButton name="the spinner" onStart={start} phase="idle" />
 * ```
 */
function StartButton({
  name,
  phase,
  onStart,
}: {
  readonly name: string
  readonly phase: WaitPhase
  readonly onStart: () => void
}): ReactElement {
  return (
    <button
      aria-label={`Start ${name}`}
      className={PILL}
      disabled={phase === 'waiting'}
      onClick={onStart}
      type="button"
    >
      {byPhase(phase, { idle: 'Start', waiting: 'Start', done: 'Run again' })}
    </button>
  )
}

/**
 * Says how many whole seconds a run has left, rounded up, so that a bar never promises zero before it is done.
 *
 * @param durationMs - How long the run lasts.
 * @param progress - How far along it is, from 0 to 1.
 * @returns The seconds left.
 *
 * @example
 * ```ts
 * secondsLeft(3000, 0.5) // => 2
 * ```
 */
function secondsLeft(durationMs: number, progress: number): number {
  return Math.ceil(((1 - progress) * durationMs) / 1000)
}

/** What a card that starts a timed wait is given. */
interface TimedCardProps {
  /** How long the wait lasts, in milliseconds. */
  readonly durationMs: number
}

/**
 * The spinner: a ring that turns while the wait lasts, and stands still for a reader who asked for less motion, as its
 * words then say. It says the system is working, and nothing about for how long.
 *
 * @param props - The wait length.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <SpinnerCard durationMs={3000} />
 * ```
 */
export function SpinnerCard({ durationMs }: TimedCardProps): ReactElement {
  const { phase, start } = useWaitRun(durationMs)
  // For a reader who asked for less motion the ring stands still, and the card's words say so (#975)
  const ringDoes = useReducedMotion() ? 'stands still' : 'turns'
  // What the status line says in each phase, whose every sentence also holds the line's room
  const spinnerSays: ByPhase<string> = {
    idle: 'Not started.',
    waiting: `Waiting. The ring ${ringDoes} until the report is ready.`,
    done: 'Done. The report is ready.',
  }
  return (
    <WaitCard
      action={<StartButton name="the spinner" onStart={start} phase={phase} />}
      fits="the wait is a few seconds long, takes one module, and nothing can say how far along it is."
      id="spinner"
      name="Spinner"
      phase={phase}
      sentences={Object.values(spinnerSays)}
      status={byPhase(phase, spinnerSays)}
    >
      {byPhase(phase, {
        idle: <p className={SENTENCE}>The report goes here.</p>,
        waiting: (
          <span
            aria-hidden="true"
            className="mx-auto mt-6 block size-10 rounded-full border-4 border-[var(--line-2)] border-t-[var(--fg)] motion-safe:animate-spin"
          />
        ),
        done: (
          <ul className={SENTENCE}>
            {REPORT_ROWS.map((row) => (
              <li key={row}>{row}</li>
            ))}
          </ul>
        ),
      })}
    </WaitCard>
  )
}

/**
 * The progress bar: a bar that fills as the work goes on, with the share done and the time left. It says how much is
 * left, which a spinner cannot.
 *
 * @param props - The wait length.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <ProgressBarCard durationMs={3000} />
 * ```
 */
export function ProgressBarCard({ durationMs }: TimedCardProps): ReactElement {
  const { phase, progress, start } = useWaitRun(durationMs)
  const percent = Math.round(progress * 100)
  const timeLeft = `, about ${secondsLeft(durationMs, progress)} s left`
  return (
    <WaitCard
      action={
        <StartButton name="the progress bar" onStart={start} phase={phase} />
      }
      fits="the work can say how far along it is, or the wait reaches ten seconds: an upload, an export, a long import."
      id="progress-bar"
      name="Progress bar"
      phase={phase}
      // The longest the line can be: a change of the status's words below changes this list too
      sentences={[
        'Not started.',
        'Waiting. 100 percent done.',
        'Done. The export is finished.',
      ]}
      status={byPhase(phase, {
        idle: 'Not started.',
        waiting: `Waiting. ${percent} percent done.`,
        done: 'Done. The export is finished.',
      })}
    >
      <div className="mt-6">
        <div
          aria-label="Export progress"
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={percent}
          className="h-3 overflow-hidden rounded-full bg-[var(--line-2)]"
          role="progressbar"
        >
          <div
            className="h-full rounded-full bg-[var(--fg-2)]"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className={`${SENTENCE} mt-3 tabular-nums`}>
          {percent}%{byPhase(phase, { idle: '', waiting: timeLeft, done: '' })}
        </p>
      </div>
    </WaitCard>
  )
}

/**
 * The list a skeleton screen stands in for, in every phase of the wait: before it, the list's room with a line that says
 * what goes there; while it lasts, a grey placeholder in each row's own box; once it is over, the rows. Each row is laid
 * out in every phase, unseen until it comes, so that a placeholder is the size of the row it stands for, whatever the
 * row's words wrap to, and the list is as tall before, during and after the wait: the skeleton card grew 12px when its
 * placeholders came and 44px (110px in WebKit) when the rows replaced them, and moved what lay under it (#1036).
 *
 * @param props - Where the wait is.
 * @returns The list, the placeholders and the rows hidden from assistive technology until the rows come.
 *
 * @example
 * ```tsx
 * <OrderList phase="waiting" />
 * ```
 */
function OrderList({ phase }: { readonly phase: WaitPhase }): ReactElement {
  return (
    <div className="grid">
      {/* Before the wait the list's room says what goes there */}
      {phase === 'idle' && (
        <p className={`${SENTENCE} [grid-area:1/1]`}>The orders go here.</p>
      )}
      <ul
        className={`space-y-3 [grid-area:1/1] ${phase === 'idle' ? 'invisible' : ''}`}
      >
        {ORDER_ROWS.map((row) => (
          <li className="flex gap-3" key={row.title}>
            <span
              aria-hidden="true"
              className={`size-10 shrink-0 rounded-lg ${byPhase(phase, {
                idle: '',
                waiting: `bg-[var(--line-2)] ${PULSE}`,
                done: 'bg-[var(--s4)]',
              })}`}
            />
            <div className="relative min-w-0 flex-1 text-[16px] leading-snug">
              {/* Lines of their own that are no paragraphs: the article's margins of a paragraph would part a row's two lines */}
              <div className={phase === 'done' ? '' : 'invisible'}>
                <span className="block text-[var(--fg)]">{row.title}</span>
                <span className="block text-[var(--fg-2)]">{row.detail}</span>
              </div>
              {/* While the wait lasts, the bars stand in the box of the row's words */}
              {phase === 'waiting' && (
                <div
                  aria-hidden="true"
                  className={`absolute inset-0 space-y-2 pt-1 ${PULSE}`}
                >
                  <div className={`${BAR} w-3/4`} />
                  <div className={`${BAR} w-1/2`} />
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * The skeleton screen: grey placeholders in the shape of the rows that are coming, replaced by the rows. It keeps the
 * layout still while the content loads.
 *
 * @param props - The wait length.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <SkeletonCard durationMs={3000} />
 * ```
 */
export function SkeletonCard({ durationMs }: TimedCardProps): ReactElement {
  const { phase, start } = useWaitRun(durationMs)
  return (
    <WaitCard
      action={
        <StartButton name="the skeleton screen" onStart={start} phase={phase} />
      }
      fits="a whole page or panel loads in under ten seconds and its layout is known, so the placeholders already have their shape."
      id="skeleton-screen"
      name="Skeleton screen"
      phase={phase}
      sentences={Object.values(SKELETON_SAYS)}
      status={byPhase(phase, SKELETON_SAYS)}
    >
      <OrderList phase={phase} />
    </WaitCard>
  )
}

/** One task of the optimistic card. */
interface Task {
  readonly title: string
  /** Whether the list shows it before the save has answered. */
  readonly isPending: boolean
}

/**
 * One row of the optimistic card's list: the task, dimmed and marked "Saving…" while the list shows it before the save
 * has answered.
 *
 * @param props - The task.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <TaskRow task={{ title: 'Task 3', isPending: true }} />
 * ```
 */
function TaskRow({ task }: { readonly task: Task }): ReactElement {
  return (
    <li
      className={`flex items-center justify-between gap-3 rounded-lg bg-[var(--s3)] px-3 py-2 text-[16px] leading-6 ${task.isPending ? 'text-[var(--fg-3)]' : 'text-[var(--fg)]'}`}
      data-pending={task.isPending}
    >
      <span>{task.title}</span>
      {task.isPending && <span className="text-[14px]">Saving…</span>}
    </li>
  )
}

/**
 * Keeps a list that scrolls in a room of its own on its newest row: each time a row comes or goes the list shows its
 * end, where a new row stands, and says whether it holds more than its room, so that the optimistic card's list can take
 * the keyboard's focus while it scrolls (no row of it takes the focus, and WebKit makes no box that scrolls a Tab stop).
 *
 * {@link OptimisticCard} calls it for its list of tasks.
 *
 * @param rowCount - How many rows the list shows.
 * @returns The list's ref, and whether the list holds more than its room.
 *
 * @example
 * ```tsx
 * const { list, isScrolling } = useNewestRowInView(tasks.length)
 * ```
 */
function useNewestRowInView(rowCount: number): {
  readonly list: RefObject<HTMLUListElement | null>
  readonly isScrolling: boolean
} {
  const list = useRef<HTMLUListElement>(null)
  const [isScrolling, setIsScrolling] = useState(false)
  // A row that comes or goes changes the list's end and whether it scrolls
  useEffect(() => {
    const box = list.current
    // The list is not in the page yet: nothing to scroll
    if (box === null) {
      return
    }
    box.scrollTo({ top: box.scrollHeight })
    setIsScrolling(box.scrollHeight > box.clientHeight)
  }, [rowCount])
  return { list, isScrolling }
}

/**
 * The optimistic update: the list shows a new task at once, dimmed and marked as saving, and settles it when the save
 * answers. When the save fails the task goes away and the card says so: the list shows what it showed before. The
 * wait is hidden for an action that nearly always works.
 *
 * @param props - The wait length: how long the made-up save takes.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <OptimisticCard durationMs={3000} />
 * ```
 */
export function OptimisticCard({ durationMs }: TimedCardProps): ReactElement {
  const [savedTasks, setSavedTasks] = useState<readonly Task[]>(
    FIRST_TASKS.map((title) => ({ title, isPending: false })),
  )
  const [shouldFail, setShouldFail] = useState(false)
  const [note, setNote] = useState('Ready. Add a task and watch the list.')
  // True from the press until the save has answered: React holds the Action's own updates until it ends
  const [isSaving, startTransition] = useTransition()
  const [shownTasks, showTask] = useOptimistic(
    savedTasks,
    (current, title: string) => [...current, { title, isPending: true }],
  )
  const nextNumber = savedTasks.length + 1
  const pendingTask = shownTasks.find((task) => task.isPending)
  const { list, isScrolling } = useNewestRowInView(shownTasks.length)

  /** Adds a task: the list shows it at once, then the made-up save answers after the wait length. */
  function addTask(): void {
    const title = `Task ${nextNumber}`
    startTransition(async () => {
      showTask(title)
      await new Promise((resolve) => setTimeout(resolve, durationMs))
      startTransition(() => {
        // A failed save leaves the saved list as it was, so the optimistic task falls away on its own
        if (shouldFail) {
          setNote(
            `Could not save ${title}. The list shows what it showed before.`,
          )
          return
        }
        setSavedTasks((current) => [...current, { title, isPending: false }])
        setNote(`Saved ${title}.`)
      })
    })
  }

  return (
    <WaitCard
      action={
        <div className="flex flex-wrap items-center gap-3">
          <button
            aria-label="Add a task"
            className={PILL}
            disabled={isSaving}
            onClick={addTask}
            type="button"
          >
            Add a task
          </button>
          <button
            aria-checked={shouldFail}
            className={PILL}
            onClick={() => {
              setShouldFail((isOn) => !isOn)
            }}
            role="switch"
            type="button"
          >
            <CheckMark isOn={shouldFail} />
            Make the save fail
          </button>
        </div>
      }
      fits="the action nearly always works, such as a like or a rename, and waiting for the answer would feel slower than the rare failure costs."
      id="optimistic-update"
      name="Optimistic update"
      phase={isSaving ? 'waiting' : 'idle'}
      // Each sentence the next save can bring: a change of the note's words changes this list too
      sentences={[
        'Ready. Add a task and watch the list.',
        `Saving Task ${nextNumber}. The list already shows it.`,
        `Saved Task ${nextNumber}.`,
        `Could not save Task ${nextNumber}. The list shows what it showed before.`,
      ]}
      status={
        pendingTask === undefined
          ? note
          : `Saving ${pendingTask.title}. The list already shows it.`
      }
    >
      {/* A Tab stop while it scrolls, in every engine, so that the keyboard's arrows bring the older tasks back */}
      <ul
        className={`${TASK_LIST_ROOM} space-y-2 overflow-y-auto`}
        ref={list}
        tabIndex={isScrolling ? 0 : undefined}
      >
        {shownTasks.map((task) => (
          <TaskRow key={task.title} task={task} />
        ))}
      </ul>
    </WaitCard>
  )
}

/** What one part of the revealed page shows: nothing before the wait, its placeholder until its time, then itself. */
type PartShows = 'nothing' | 'placeholder' | 'part'

/**
 * One part of the page that the last card reveals: what it shows once it is ready, and the placeholder that holds its
 * place until then. Both stand in one cell, laid out in every phase and seen only in their own, so that the part is as
 * tall with its placeholder as with itself and as tall before the wait (revealing nested content grew 61px in its run,
 * #1036). What a part shows is lines and no paragraph or list, whose margins in the article would stand the part's words
 * below the top of the cell where its placeholder stands.
 *
 * @param props - What the part shows now, and what stands in each case.
 * @returns The part.
 *
 * @example
 * ```tsx
 * <RevealPart placeholder={<div />} ready={<p>Title</p>} shows="placeholder" />
 * ```
 */
function RevealPart({
  shows,
  ready,
  placeholder,
}: {
  readonly shows: PartShows
  readonly ready: ReactNode
  readonly placeholder: ReactNode
}): ReactElement {
  return (
    <div className="grid">
      <div className={`[grid-area:1/1] ${shows === 'part' ? '' : 'invisible'}`}>
        {ready}
      </div>
      <div
        aria-hidden="true"
        className={`[grid-area:1/1] ${shows === 'placeholder' ? PULSE : 'invisible'}`}
      >
        {placeholder}
      </div>
    </div>
  )
}

/**
 * The page that the last card reveals part by part: the title first, the text after it, the related list last. Before
 * the wait its room says what goes there.
 *
 * @param props - Where the wait is, and which parts are ready.
 * @returns The page.
 *
 * @example
 * ```tsx
 * <RevealedPage phase="waiting" readyParts={['title']} />
 * ```
 */
function RevealedPage({
  phase,
  readyParts,
}: {
  readonly phase: WaitPhase
  readonly readyParts: readonly PartId[]
}): ReactElement {
  // Before the wait no part shows; while it lasts each shows its placeholder until it is ready
  const showsOf = (part: PartId): PartShows =>
    byPhase<PartShows>(phase, {
      idle: 'nothing',
      waiting: readyParts.includes(part) ? 'part' : 'placeholder',
      done: 'part',
    })
  return (
    <div className="grid">
      {/* Before the wait the page's room says what goes there */}
      {phase === 'idle' && (
        <p className={`${SENTENCE} [grid-area:1/1]`}>
          The page goes here, part by part.
        </p>
      )}
      <div
        className="space-y-4 [grid-area:1/1]"
        data-ready-parts={readyParts.length}
      >
        <RevealPart
          placeholder={<div className={`${BAR} h-5 w-2/3`} />}
          ready={
            <span className="block text-[18px] leading-snug font-medium text-[var(--fg)]">
              Garden notes
            </span>
          }
          shows={showsOf('title')}
        />
        <RevealPart
          placeholder={
            <div className="space-y-2">
              <div className={`${BAR} w-full`} />
              <div className={`${BAR} w-5/6`} />
            </div>
          }
          ready={
            <span className={`${SENTENCE} block`}>
              Seeds went in on Monday. The first shoots are a hand high.
            </span>
          }
          shows={showsOf('text')}
        />
        <RevealPart
          placeholder={
            <div className="space-y-2">
              <div className={`${BAR} w-1/3`} />
              <div className={`${BAR} w-1/4`} />
            </div>
          }
          ready={
            <span className={`${SENTENCE} block`}>
              <span className="block">Watering plan</span>
              <span className="block">Seed list</span>
            </span>
          }
          shows={showsOf('related')}
        />
      </div>
    </div>
  )
}

/**
 * Revealing nested content: a page whose parts arrive one after another. The title comes first, the text after it, the
 * related list last; each part shows a placeholder until its own time, so that the first useful content never waits
 * for the slowest part.
 *
 * @param props - The wait length.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <RevealCard durationMs={3000} />
 * ```
 */
export function RevealCard({ durationMs }: TimedCardProps): ReactElement {
  const { phase, progress, start } = useWaitRun(durationMs)
  const readyParts = STAGES.filter(({ readyAt }) => progress >= readyAt).map(
    ({ part }) => part,
  )
  return (
    <WaitCard
      action={
        <StartButton
          name="revealing nested content"
          onStart={start}
          phase={phase}
        />
      }
      fits="the parts of a page load at different speeds, so what is ready can be read while the rest is still on its way."
      id="revealing-nested-content"
      name="Revealing nested content"
      phase={phase}
      // The longest the line can be: a change of the status's words below changes this list too
      sentences={[
        'Not started.',
        'Waiting. 3 of 3 parts are ready.',
        'Done. All 3 parts are ready.',
      ]}
      status={byPhase(phase, {
        idle: 'Not started.',
        waiting: `Waiting. ${readyParts.length} of 3 parts are ready.`,
        done: 'Done. All 3 parts are ready.',
      })}
    >
      <RevealedPage phase={phase} readyParts={readyParts} />
    </WaitCard>
  )
}
