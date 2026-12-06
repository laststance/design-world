import type { ScreenIconName } from '../shared/screen-icons.tsx'

/** What kind of thing a resource is, which sets its drawing and the grey words under its name. */
export type ResourceKind =
  'Web page' | 'Document' | 'Spreadsheet' | 'Drawing' | 'Note'

/** One row of a section. */
export interface Resource {
  /** The resource's id, unique on the whole screen. */
  readonly id: string
  /** Its name. */
  readonly title: string
  /** Its kind. */
  readonly kind: ResourceKind
  /** A line the reader may add; empty by default. */
  readonly note: string
}

/** A titled run of resources. */
export interface ResourceSection {
  /** The section's id. */
  readonly id: string
  /** Its title. */
  readonly title: string
  /** Its rows, in order; none for an empty section. */
  readonly resources: readonly Resource[]
}

/** A board: the page of sections the list rail chooses. */
interface ResourceBoard {
  /** The board's id. */
  readonly id: string
  /** Its name in the rail. */
  readonly label: string
  /** Its sections, in order. */
  readonly sections: readonly ResourceSection[]
}

/** The drawing of each kind. */
export const KIND_ICONS: Readonly<Record<ResourceKind, ScreenIconName>> = {
  'Web page': 'globe',
  Document: 'file',
  Spreadsheet: 'grid',
  Drawing: 'pencil',
  Note: 'bookmark',
}

/** The made-up boards the screen starts with. */
const INITIAL_BOARDS: readonly ResourceBoard[] = [
  {
    id: 'studio',
    label: 'Studio',
    sections: [
      {
        id: 'reading',
        title: 'Reading',
        resources: [
          {
            id: 'r1',
            title: 'Notes on tide tables',
            kind: 'Web page',
            note: '',
          },
          {
            id: 'r2',
            title: 'A short history of signage',
            kind: 'Document',
            note: '',
          },
          {
            id: 'r3',
            title: 'Paper weights compared',
            kind: 'Spreadsheet',
            note: '',
          },
          {
            id: 'r4',
            title: 'Lettering practice sheet',
            kind: 'Drawing',
            note: '',
          },
        ],
      },
      {
        id: 'tools',
        title: 'Tools',
        resources: [
          {
            id: 't1',
            title: 'Colour contrast checker',
            kind: 'Web page',
            note: '',
          },
          { id: 't2', title: 'Print order form', kind: 'Document', note: '' },
        ],
      },
      { id: 'archive', title: 'Archive', resources: [] },
    ],
  },
  {
    id: 'garden',
    label: 'Garden',
    sections: [
      {
        id: 'beds',
        title: 'Beds',
        resources: [
          {
            id: 'g1',
            title: 'Planting calendar',
            kind: 'Spreadsheet',
            note: '',
          },
          { id: 'g2', title: 'Soil test results', kind: 'Document', note: '' },
        ],
      },
      { id: 'wishlist', title: 'Wish list', resources: [] },
    ],
  },
]

/** What the last removal took away, so that Undo can put it back where it stood. */
export type Removal =
  | {
      readonly kind: 'resource'
      readonly resource: Resource
      readonly sectionId: string
      readonly index: number
      readonly sectionTitle: string
    }
  | {
      readonly kind: 'section'
      readonly section: ResourceSection
      readonly index: number
    }

/** What the screen remembers. */
interface ResourceState {
  /** The boards, with their sections and rows as the reader has left them. */
  readonly boards: readonly ResourceBoard[]
  /** The id of the board on screen. */
  readonly boardId: string
  /** The last removal, which the toast offers to undo; `null` when there is none. */
  readonly removal: Removal | null
  /** What the last change did, for the live region. */
  readonly message: string
  /** How many things the reader has added, which numbers the new ones. */
  readonly addedCount: number
}

/** What a reader can do. */
export type ResourceAction =
  | { readonly type: 'board'; readonly id: string }
  | { readonly type: 'remove-resource'; readonly id: string }
  | { readonly type: 'delete-section'; readonly id: string }
  | { readonly type: 'undo' }
  | { readonly type: 'dismiss' }
  | {
      readonly type: 'edit'
      readonly id: string
      readonly title: string
      readonly note: string
    }
  | {
      readonly type: 'add'
      readonly sectionId: string
      readonly title: string
      readonly kind: ResourceKind
    }
  | { readonly type: 'announce'; readonly message: string }

/**
 * Builds the first state: the Studio board, nothing removed.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialResourceState().boardId // => 'studio'
 * ```
 */
export function initialResourceState(): ResourceState {
  return {
    boards: INITIAL_BOARDS,
    boardId: 'studio',
    removal: null,
    message: '',
    addedCount: 0,
  }
}

/**
 * Finds the board on screen.
 *
 * @param state - The state.
 * @returns The board; the first one when the id is unknown.
 *
 * @example
 * ```ts
 * currentBoardOf(initialResourceState()).label // => 'Studio'
 * ```
 */
export function currentBoardOf(state: ResourceState): ResourceBoard {
  return (
    state.boards.find((board) => board.id === state.boardId) ??
    INITIAL_BOARDS[0] ??
    state.boards[0] ?? { id: '', label: '', sections: [] }
  )
}

/**
 * Replaces the sections of the board on screen.
 *
 * @param state - The state.
 * @param sections - The board's new sections.
 * @returns The boards with the change made.
 */
function withSections(
  state: ResourceState,
  sections: readonly ResourceSection[],
): readonly ResourceBoard[] {
  return state.boards.map((board) =>
    board.id === state.boardId ? { ...board, sections } : board,
  )
}

/**
 * Takes a resource out of the board on screen and remembers where it stood, with no question asked.
 *
 * @param state - The state.
 * @param id - The resource's id.
 * @returns The state without it and with the removal to undo; the same state for an id the board lacks.
 */
function removeResource(state: ResourceState, id: string): ResourceState {
  const board = currentBoardOf(state)
  const section = board.sections.find((candidate) =>
    candidate.resources.some((resource) => resource.id === id),
  )
  const index =
    section?.resources.findIndex((resource) => resource.id === id) ?? -1
  const resource = section?.resources[index]
  // A resource that is not on the board has nothing to remove
  if (section === undefined || resource === undefined) {
    return state
  }
  return {
    ...state,
    boards: withSections(
      state,
      board.sections.map((candidate) =>
        candidate.id === section.id
          ? {
              ...candidate,
              resources: candidate.resources.filter((item) => item.id !== id),
            }
          : candidate,
      ),
    ),
    removal: {
      kind: 'resource',
      resource,
      sectionId: section.id,
      index,
      sectionTitle: section.title,
    },
    message: `Removed ${resource.title} from ${section.title}. Undo is offered below.`,
  }
}

/**
 * Puts back what the last removal took out, in the place it stood.
 *
 * @param state - The state.
 * @returns The state with the row or the section back and the removal let go; the same state when nothing was removed.
 */
function undoRemoval(state: ResourceState): ResourceState {
  const { removal } = state
  // With nothing removed there is nothing to put back
  if (removal === null) {
    return state
  }
  const board = currentBoardOf(state)
  const sections =
    removal.kind === 'section'
      ? [
          ...board.sections.slice(0, removal.index),
          removal.section,
          ...board.sections.slice(removal.index),
        ]
      : board.sections.map((section) =>
          section.id === removal.sectionId
            ? {
                ...section,
                resources: [
                  ...section.resources.slice(0, removal.index),
                  removal.resource,
                  ...section.resources.slice(removal.index),
                ],
              }
            : section,
        )
  return {
    ...state,
    boards: withSections(state, sections),
    removal: null,
    message:
      removal.kind === 'section'
        ? `Section ${removal.section.title} is back.`
        : `${removal.resource.title} is back in ${removal.sectionTitle}.`,
  }
}

/**
 * Applies what a reader did. A removal asks no question: the row goes at once and the toast offers Undo; a second removal
 * makes the first one final.
 *
 * @param state - The state before.
 * @param action - What the reader did.
 * @returns The state after.
 *
 * @example
 * ```ts
 * resourceReducer(initialResourceState(), { type: 'remove-resource', id: 'r1' }).removal?.kind // => 'resource'
 * ```
 */
export function resourceReducer(
  state: ResourceState,
  action: ResourceAction,
): ResourceState {
  // Each kind of action is one case
  switch (action.type) {
    case 'board':
      return { ...state, boardId: action.id, removal: null, message: '' }
    case 'remove-resource':
      return removeResource(state, action.id)
    case 'delete-section': {
      const board = currentBoardOf(state)
      const index = board.sections.findIndex(
        (section) => section.id === action.id,
      )
      const section = board.sections[index]
      // A section the board lacks has nothing to delete
      if (section === undefined) {
        return state
      }
      return {
        ...state,
        boards: withSections(
          state,
          board.sections.filter((candidate) => candidate.id !== action.id),
        ),
        removal: { kind: 'section', section, index },
        message: `Deleted the section ${section.title}. Undo is offered below.`,
      }
    }
    case 'undo':
      return undoRemoval(state)
    case 'dismiss':
      return { ...state, removal: null }
    case 'edit':
      return {
        ...state,
        boards: withSections(
          state,
          currentBoardOf(state).sections.map((section) => ({
            ...section,
            resources: section.resources.map((resource) =>
              resource.id === action.id
                ? {
                    ...resource,
                    title:
                      action.title.trim() === ''
                        ? resource.title
                        : action.title.trim(),
                    note: action.note.trim(),
                  }
                : resource,
            ),
          })),
        ),
        message: 'Saved.',
      }
    case 'add': {
      const number = state.addedCount + 1
      const resource: Resource = {
        id: `added-${String(number)}`,
        title: action.title,
        kind: action.kind,
        note: '',
      }
      return {
        ...state,
        boards: withSections(
          state,
          currentBoardOf(state).sections.map((section) =>
            section.id === action.sectionId
              ? { ...section, resources: [...section.resources, resource] }
              : section,
          ),
        ),
        addedCount: number,
        message: `Added ${action.title}.`,
      }
    }
    case 'announce':
      return { ...state, message: action.message }
  }
}
