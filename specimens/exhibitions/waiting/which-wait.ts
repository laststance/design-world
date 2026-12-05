/** How long the wait lasts, in the three bands the limits of Nielsen Norman Group's articles draw. */
export const WAIT_LENGTHS = [
  { id: 'instant', label: 'Under 1 second' },
  { id: 'short', label: '1 to 9 seconds' },
  { id: 'long', label: '10 seconds or more' },
] as const

/** What the reader is waiting for. */
export const WAIT_SUBJECTS = [
  { id: 'page', label: 'A whole page or panel whose layout is known' },
  { id: 'module', label: 'One small module, such as a card or a button' },
  { id: 'action', label: 'A save or a like that nearly always works' },
  { id: 'parts', label: 'A page whose parts arrive at different times' },
  { id: 'job', label: 'A job that can report how far along it is' },
] as const

/** The id of one band of wait length. */
export type WaitLengthId = (typeof WAIT_LENGTHS)[number]['id']

/** The id of one thing a reader can be waiting for. */
export type WaitSubjectId = (typeof WAIT_SUBJECTS)[number]['id']

/** The id of one way to wait: the five of the exhibition, and no indicator at all. */
type WaitKindId =
  | 'nothing'
  | 'spinner'
  | 'progress-bar'
  | 'skeleton-screen'
  | 'optimistic-update'
  | 'revealing-nested-content'

/** The way to wait that fits a wait: its name, and why it fits, in a sentence. */
interface FittingWait {
  readonly id: WaitKindId
  /** The name a source holds for it. */
  readonly name: string
  readonly reason: string
}

/** The names of the ways to wait, each a word a source holds: Nielsen Norman Group, Material Design and React. */
const NAMES: Readonly<Record<WaitKindId, string>> = {
  nothing: 'No indicator',
  spinner: 'Spinner',
  'progress-bar': 'Progress bar',
  'skeleton-screen': 'Skeleton screen',
  'optimistic-update': 'Optimistic update',
  'revealing-nested-content': 'Revealing nested content',
}

/** Why each way to wait fits, in the site's own words. */
const REASONS: Readonly<Record<WaitKindId, string>> = {
  nothing:
    'Under about a second the result feels immediate, so an indicator would only flash. Show the result when it is there.',
  spinner:
    'A few seconds in one module suits a looped indicator: it says the system is working without promising a time.',
  'progress-bar':
    'When the work can say how far along it is, or the wait reaches ten seconds, a percent-done indicator tells the reader how much is left.',
  'skeleton-screen':
    'The layout is known and the wait is under ten seconds, so placeholders in its shape keep the page from jumping when the content comes.',
  'optimistic-update':
    'Show the result of the action at once and settle it when the server answers; put it back, and say so, if the save fails.',
  'revealing-nested-content':
    'Show each part as it is ready and keep a placeholder where the rest will come, so that the first useful content never waits for the slowest part.',
}

/**
 * Chooses the way to wait that fits what the reader is waiting for and for how long.
 *
 * The rules follow the limits of Nielsen Norman Group's articles on response times, progress indicators and skeleton
 * screens (under 1 second needs no indicator, a looped indicator and a skeleton screen suit under 10 seconds, a
 * percent-done indicator suits 10 seconds or more), and React's documents on `useOptimistic` and `<Suspense>`. The
 * "Which one fits" piece calls it each time the reader changes a choice.
 *
 * @param subject - What the reader is waiting for.
 * @param length - How long the wait lasts.
 * @returns The fitting way to wait, with its name and the reason.
 *
 * @example
 * ```ts
 * fittingWait('page', 'short').name // => 'Skeleton screen'
 * fittingWait('page', 'long').name // => 'Progress bar'
 * fittingWait('action', 'instant').name // => 'No indicator'
 * ```
 */
export function fittingWait(
  subject: WaitSubjectId,
  length: WaitLengthId,
): FittingWait {
  return describe(kindOfWait(subject, length))
}

/**
 * Picks the id of the way to wait: the rules of {@link fittingWait}, before they are given words.
 *
 * @param subject - What the reader is waiting for.
 * @param length - How long the wait lasts.
 * @returns The id of the fitting way to wait.
 */
function kindOfWait(subject: WaitSubjectId, length: WaitLengthId): WaitKindId {
  // A wait this short needs no indicator, whatever it is for
  if (length === 'instant') {
    return 'nothing'
  }
  // The ways that do not depend on the length once it is a wait
  if (subject === 'action') {
    return 'optimistic-update'
  }
  // A page whose parts arrive at different times reveals them as they come
  if (subject === 'parts') {
    return 'revealing-nested-content'
  }
  // A job that reports how far along it is shows a bar
  if (subject === 'job') {
    return 'progress-bar'
  }
  // A page or a module: under ten seconds each has a way of its own, and from ten seconds both take a progress bar
  if (length === 'long') {
    return 'progress-bar'
  }
  return subject === 'page' ? 'skeleton-screen' : 'spinner'
}

/**
 * Gives a way to wait its name and its reason.
 *
 * @param id - The id of the way to wait.
 * @returns The way to wait with its words.
 */
function describe(id: WaitKindId): FittingWait {
  return { id, name: NAMES[id], reason: REASONS[id] }
}
