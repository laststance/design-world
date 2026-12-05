/**
 * The rules of the publish combo button: which way of publishing the main button carries, what choosing in the menu does
 * (it only relabels the main button), what a press on the main button does, when both halves are off, and what the
 * page's status line says. Pure TypeScript with no DOM, so that every rule is tested without a browser; the specimen's
 * components only draw what {@link publishReducer} has decided.
 */

/** The ids of the three ways of publishing a post. */
type MethodId = 'now' | 'tomorrow' | 'draft'

/** One way of publishing: its title, a line on what it will do, and the words of the work and the result. */
interface PublishMethod {
  /** The method's id, unique in {@link METHODS}. */
  readonly id: MethodId
  /** The title, which is also the words of the main button while the method is chosen. */
  readonly title: string
  /** One line on what the method will do to the post and to the readers, shown under the title in the menu. */
  readonly consequence: string
  /** The one word the main button says while the work runs. */
  readonly busyWord: string
  /** What the post's status reads afterwards. */
  readonly status: string
  /** The sentence of the status line when the work is done. */
  readonly result: string
}

/** The ways of publishing a made-up post, in the order of the menu. Nothing in them is a real product. */
export const METHODS: readonly PublishMethod[] = [
  {
    id: 'now',
    title: 'Publish now',
    consequence:
      'Readers see the post at once, and followers get an email about it.',
    busyWord: 'Publishing',
    status: 'Live',
    result: 'The post is live and the email is on its way.',
  },
  {
    id: 'tomorrow',
    title: 'Publish tomorrow',
    consequence:
      'The post stays hidden until 9:00 tomorrow, then goes live by itself.',
    busyWord: 'Scheduling',
    status: 'Scheduled for 9:00 tomorrow',
    result: 'The post is scheduled for 9:00 tomorrow.',
  },
  {
    id: 'draft',
    title: 'Save as a draft',
    consequence: 'Only you can see it. Nothing goes live and nothing is sent.',
    busyWord: 'Saving',
    status: 'Draft',
    result: 'The post is saved as a draft.',
  },
]

/** Where the main button's work stands. */
type Phase = 'idle' | 'working'

/** Everything the combo button's rules know. */
interface PublishState {
  /** The way of publishing the main button carries. */
  readonly methodId: MethodId
  /** Whether the main button's work runs. */
  readonly phase: Phase
  /** Whether the preview check fails, which turns both halves off: the page's switch, so that the off state can be reached. */
  readonly isCheckFailing: boolean
  /** What the post's status reads: its last result. */
  readonly status: string
  /** The sentence of the page's status line: what the last press did. */
  readonly message: string
}

/** What the reader and the pretend server can do to the combo button. */
type PublishAction =
  | { readonly type: 'choose'; readonly methodId: MethodId }
  | { readonly type: 'run' }
  | { readonly type: 'finish' }
  | { readonly type: 'fail-check'; readonly isFailing: boolean }

/**
 * Makes the state the specimen starts in: the first way chosen, the post a draft, the check passing.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialPublishState().methodId // => 'now'
 * ```
 */
export function initialPublishState(): PublishState {
  return {
    methodId: 'now',
    phase: 'idle',
    isCheckFailing: false,
    status: 'Draft',
    message: 'Nothing yet.',
  }
}

/**
 * Finds a way of publishing.
 *
 * @param methodId - The method's id.
 * @returns The method.
 * @throws When the id names no method, which the type of the id rules out.
 *
 * @example
 * ```ts
 * methodOf('draft').title // => 'Save as a draft'
 * ```
 */
export function methodOf(methodId: MethodId): PublishMethod {
  const method = METHODS.find((candidate) => candidate.id === methodId)
  // The ids are a closed list, so a method always stands behind an id
  if (method === undefined) {
    throw new Error(`No method is called ${methodId}.`)
  }
  return method
}

/**
 * Tells whether a value is the id of a method, for the menu's group, which reports its value as a plain string.
 *
 * @param value - What the group reported.
 * @returns `true` for the id of a method.
 *
 * @example
 * ```ts
 * isMethodId('draft') // => true
 * isMethodId('later') // => false
 * ```
 */
export function isMethodId(value: unknown): value is MethodId {
  return METHODS.some((method) => method.id === value)
}

/**
 * Tells whether both halves are off: the work runs, or the preview check fails.
 *
 * @param state - The combo button's state.
 * @returns `true` when neither half can do anything.
 *
 * @example
 * ```ts
 * isPublishBlocked({ ...initialPublishState(), isCheckFailing: true }) // => true
 * ```
 */
export function isPublishBlocked(state: PublishState): boolean {
  return state.phase === 'working' || state.isCheckFailing
}

/**
 * Applies what the reader or the pretend server did to the combo button.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after. Choosing, running and finishing do nothing while the combo button is blocked.
 *
 * @example
 * ```ts
 * publishReducer(initialPublishState(), { type: 'choose', methodId: 'draft' }).methodId // => 'draft'
 * ```
 */
export function publishReducer(
  state: PublishState,
  action: PublishAction,
): PublishState {
  // Each kind of action has its own rule
  switch (action.type) {
    // Choosing only relabels the main button: nothing is published by it
    case 'choose':
      return state.phase === 'working'
        ? state
        : {
            ...state,
            methodId: action.methodId,
            message: `The main button now says "${methodOf(action.methodId).title}". Nothing was published yet.`,
          }
    case 'run':
      return isPublishBlocked(state)
        ? state
        : {
            ...state,
            phase: 'working',
            message: `${methodOf(state.methodId).busyWord} the post.`,
          }
    case 'finish':
      return state.phase === 'working'
        ? {
            ...state,
            phase: 'idle',
            status: methodOf(state.methodId).status,
            message: methodOf(state.methodId).result,
          }
        : state
    case 'fail-check':
      return {
        ...state,
        isCheckFailing: action.isFailing,
        message: action.isFailing
          ? 'The preview check fails. Both halves are off.'
          : 'The preview check passes. The button is on again.',
      }
  }
}
