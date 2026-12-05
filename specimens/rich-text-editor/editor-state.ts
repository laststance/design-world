import { NO_MARKS, sameMarks } from './document-model.ts'
import type { Marks } from './document-model.ts'

/** What the page remembers about the editor besides the text, which the browser's editing region owns. */
interface EditorState {
  /** Which formats are on at the caret: the state of each toolbar button. */
  readonly marks: Marks
  /** Whether the region holds nothing a reader could see, so that the placeholder shows. */
  readonly isEmpty: boolean
  /** The document the region keeps, as markup: what a save would send. */
  readonly kept: string
  /** Whether the region may be changed: a read-only region can be read, selected and copied, and nothing else. */
  readonly isReadOnly: boolean
  /** The sentence the live region says: what the last action did. */
  readonly message: string
}

/** What can happen to the editor. */
export type EditorAction =
  | { readonly type: 'marks'; readonly marks: Marks }
  | {
      readonly type: 'content'
      readonly isEmpty: boolean
      readonly kept: string
      readonly message?: string
    }
  | { readonly type: 'say'; readonly message: string }
  | { readonly type: 'set-read-only'; readonly isReadOnly: boolean }

/** The markup the editing region starts with: a made-up note of a lake weekend, with the three marks and a list. */
export const SAMPLE_HTML =
  '<p><strong>Packing list</strong> for the lake weekend. Bring <em>warm layers</em> and a <u>paper map</u>.</p>' +
  '<ul><li>Tent and stakes</li><li>Water filter</li><li>Card games</li></ul>' +
  '<p>Leave by nine on Saturday.</p>'

/** The document the sample keeps, written out: what the kept document of the starting region says. */
const SAMPLE_KEPT =
  '<p><strong>Packing list</strong> for the lake weekend. Bring <em>warm layers</em> and a <u>paper map</u>.</p>\n' +
  '<ul>\n  <li>Tent and stakes</li>\n  <li>Water filter</li>\n  <li>Card games</li>\n</ul>\n' +
  '<p>Leave by nine on Saturday.</p>'

/** The sentence the live region starts with, before anything is done. */
const FIRST_MESSAGE = 'Nothing formatted yet.'

/**
 * Gives the state the editor starts in: the sample note in the region, no format on, and a region that can be changed.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialEditorState().isEmpty // => false
 * ```
 */
export function initialEditorState(): EditorState {
  return {
    marks: NO_MARKS,
    isEmpty: false,
    kept: SAMPLE_KEPT,
    isReadOnly: false,
    message: FIRST_MESSAGE,
  }
}

/**
 * The editor's reducer: every move of the caret that changes a mark, every edit that changes the kept document, every
 * sentence for the live region and the switch to read only goes through it.
 *
 * A reading of the marks that is the same as the one before changes nothing, so that the caret moving through plain text
 * draws nothing.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * editorReducer(initialEditorState(), { type: 'say', message: 'Hi.' }).message // => 'Hi.'
 * ```
 */
export function editorReducer(
  state: EditorState,
  action: EditorAction,
): EditorState {
  // One answer for each thing that can happen to the editor
  switch (action.type) {
    case 'marks':
      return sameMarks(state.marks, action.marks)
        ? state
        : { ...state, marks: action.marks }
    case 'content':
      return {
        ...state,
        isEmpty: action.isEmpty,
        kept: action.kept,
        message: action.message ?? state.message,
      }
    case 'say':
      return { ...state, message: action.message }
    case 'set-read-only':
      return {
        ...state,
        isReadOnly: action.isReadOnly,
        message: action.isReadOnly
          ? 'Read only. Typing and formatting are off.'
          : 'Editing is on.',
      }
  }
}
