/**
 * The rules of the one-question-per-screen waitlist: which question is on screen, what each answer must be, what Enter,
 * Previous and the finish do, and what the live region says after each. Pure TypeScript with no DOM, so that every
 * rule is tested without a browser; the specimen's components only draw what {@link questionsReducer} has decided.
 */

/** The ids of the three questions, in the order they are asked. */
type QuestionId = 'name' | 'email' | 'plan'

/** One question: the words the screen holds, and what its field accepts. */
interface Question {
  /** The question's id, unique in {@link QUESTIONS}. */
  readonly id: QuestionId
  /** The question itself, which is the visible label of its field. */
  readonly prompt: string
  /** A short explanation under the question. */
  readonly hint: string
  /** Whether an empty answer is turned away. */
  readonly isRequired: boolean
  /** The field's input type. */
  readonly inputType: 'text' | 'email'
  /** The words in the empty field, which never carry anything the reader needs. */
  readonly placeholder: string
  /** What a browser may fill the field with: the first name, the address, or nothing. */
  readonly autoComplete: 'given-name' | 'email' | 'off'
}

/** The questions of a made-up waitlist, in order. Nothing in them is a real product. */
const QUESTIONS: readonly Question[] = [
  {
    id: 'name',
    prompt: 'What should we call you?',
    hint: 'Tarnquoll is a pretend scheduling tool. A first name is enough.',
    isRequired: true,
    inputType: 'text',
    placeholder: 'Your first name',
    autoComplete: 'given-name',
  },
  {
    id: 'email',
    prompt: 'Where can we send your invitation?',
    hint: 'We write once, on the day your place opens. Nothing is sent from this page.',
    isRequired: true,
    inputType: 'email',
    placeholder: 'you@example.org',
    autoComplete: 'email',
  },
  {
    id: 'plan',
    prompt: 'What would you plan with Tarnquoll first?',
    hint: 'A trip, a rota or a week of lessons. You can leave this one empty.',
    isRequired: false,
    inputType: 'text',
    placeholder: 'A few words',
    autoComplete: 'off',
  },
]

/** Which way the reader moved last, which decides the way the next question slides in. */
type Direction = 'forward' | 'back'

/** Where the form stands: asking, sending the last answer, or finished. */
type Phase = 'asking' | 'sending' | 'done'

/** Everything the form's rules know. */
export interface QuestionsState {
  /** The index of the question on screen in {@link QUESTIONS}. */
  readonly index: number
  /** What the reader has written for each question; an empty string for one not answered. */
  readonly answers: Readonly<Record<QuestionId, string>>
  /** The message under the field, or `null` while the answer is fine or not yet sent. */
  readonly error: string | null
  /** Where the form stands. */
  readonly phase: Phase
  /** The way the reader moved last. */
  readonly direction: Direction
  /** How many times focus has had to move to a new field or heading; 0 until the reader's first press. */
  readonly focusRequest: number
  /** The sentence the polite live region says. */
  readonly message: string
}

/** What the reader and the pretend server can do to the form. */
type QuestionsAction =
  | { readonly type: 'type'; readonly value: string }
  | { readonly type: 'submit' }
  | { readonly type: 'previous' }
  | { readonly type: 'finish' }
  | { readonly type: 'restart' }

/** What a plain-looking address needs: something, an at sign, something, a dot and something. */
const ADDRESS_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u

/**
 * Tells how many questions the form asks.
 *
 * @returns The number of questions.
 *
 * @example
 * ```ts
 * questionCount() // => 3
 * ```
 */
export function questionCount(): number {
  return QUESTIONS.length
}

/**
 * Finds the question on screen.
 *
 * @param index - The question's place in {@link QUESTIONS}.
 * @returns The question; the last one for an index past the end, so that no draw can fail on a stale index.
 * @throws When the list of questions is empty, which no build of this specimen holds.
 *
 * @example
 * ```ts
 * questionAt(1).id // => 'email'
 * ```
 */
export function questionAt(index: number): Question {
  const question = QUESTIONS[Math.min(Math.max(index, 0), QUESTIONS.length - 1)]
  // The list is never empty, so a question always stands at the clamped place
  if (question === undefined) {
    throw new Error('The list of questions is empty.')
  }
  return question
}

/**
 * Tells what is wrong with an answer, in words that name what to change.
 *
 * @param question - The question that was answered.
 * @param answer - What the reader wrote.
 * @returns The message to show under the field, or `null` when the answer is fine.
 *
 * @example
 * ```ts
 * problemWith(questionAt(1), 'mira.example.org') // => 'That address needs an @ sign and a domain, such as you@example.org.'
 * ```
 */
export function problemWith(question: Question, answer: string): string | null {
  const trimmed = answer.trim()
  // An empty answer to a required question is turned away; an empty optional one is a skip
  if (trimmed === '') {
    return question.isRequired ? 'Write an answer to go on.' : null
  }
  // An address that does not look like one is turned away with the shape it needs
  if (question.inputType === 'email' && !ADDRESS_SHAPE.test(trimmed)) {
    return 'That address needs an @ sign and a domain, such as you@example.org.'
  }
  return null
}

/**
 * Makes the state the form starts in: the first question, no answers.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialQuestionsState().index // => 0
 * ```
 */
export function initialQuestionsState(): QuestionsState {
  return {
    index: 0,
    answers: { name: '', email: '', plan: '' },
    error: null,
    phase: 'asking',
    direction: 'forward',
    focusRequest: 0,
    message: '',
  }
}

/**
 * Says which question the reader is on, in words, for the live region and for the sentence above the field.
 *
 * @param index - The question's place in {@link QUESTIONS}.
 * @returns For example `Question 2 of 3`.
 *
 * @example
 * ```ts
 * positionLabel(1) // => 'Question 2 of 3'
 * ```
 */
export function positionLabel(index: number): string {
  return `Question ${String(index + 1)} of ${String(QUESTIONS.length)}`
}

/**
 * Moves to another question and says so: the field of the new question takes focus, and the live region reads its
 * place and its words.
 *
 * @param state - The state before the move.
 * @param index - The question to go to.
 * @param direction - The way the reader moves.
 * @returns The state on the new question.
 */
function moveTo(
  state: QuestionsState,
  index: number,
  direction: Direction,
): QuestionsState {
  return {
    ...state,
    index,
    error: null,
    direction,
    focusRequest: state.focusRequest + 1,
    message: `${positionLabel(index)}. ${questionAt(index).prompt}`,
  }
}

/**
 * Answers Enter, the OK button and the Next arrow: a wrong answer stays on its question with the message, a right one
 * goes on to the next question, and the last one is sent.
 *
 * @param state - The state before the press.
 * @returns The state after it.
 */
function submit(state: QuestionsState): QuestionsState {
  const question = questionAt(state.index)
  const problem = problemWith(question, state.answers[question.id])
  // A wrong answer stays where it is and says what to change
  if (problem !== null) {
    return { ...state, error: problem }
  }
  // The last answer is sent
  if (state.index === QUESTIONS.length - 1) {
    return {
      ...state,
      error: null,
      phase: 'sending',
      message: 'Sending your answers.',
    }
  }
  return moveTo(state, state.index + 1, 'forward')
}

/**
 * Applies what the reader or the pretend server did to the form.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after. A press that cannot apply (Previous on the first question, a press while sending) leaves the state as it was.
 *
 * @example
 * ```ts
 * questionsReducer(initialQuestionsState(), { type: 'submit' }).error // => 'Write an answer to go on.'
 * ```
 */
export function questionsReducer(
  state: QuestionsState,
  action: QuestionsAction,
): QuestionsState {
  // Nothing but the end of the sending and a fresh start is taken while the answers are on their way or done
  if (state.phase !== 'asking' && action.type !== 'finish') {
    return action.type === 'restart' ? initialQuestionsState() : state
  }
  // Each kind of action has its own rule
  switch (action.type) {
    // Each key writes into the answer of the question on screen and clears an old message
    case 'type':
      return {
        ...state,
        answers: {
          ...state.answers,
          [questionAt(state.index).id]: action.value,
        },
        error: null,
      }
    case 'submit':
      return submit(state)
    // Previous never asks for a valid answer: what was typed stays where it was
    case 'previous':
      return state.index === 0 ? state : moveTo(state, state.index - 1, 'back')
    case 'finish':
      return state.phase === 'sending'
        ? {
            ...state,
            phase: 'done',
            focusRequest: state.focusRequest + 1,
            message: 'Done. You are on the list.',
          }
        : state
    case 'restart':
      return initialQuestionsState()
  }
}
