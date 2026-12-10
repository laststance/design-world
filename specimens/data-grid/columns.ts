/**
 * The columns of the data grid specimen and the sizes it is drawn at. Pure TypeScript with no DOM: the model, the
 * geometry and the components all read the same list, so that a column is described once.
 */

/** The columns that hold a record's values; the check box column of the row selection is not one of them. */
export type ColumnId =
  | 'item'
  | 'sku'
  | 'category'
  | 'quantity'
  | 'price'
  | 'inStock'
  | 'shelf'
  | 'note'

/** A column of the grid as a cell can stand in it: the selection column or one of the record's. */
export type GridColumnId = 'select' | ColumnId

/** How a cell is edited: the four editors of the specimen, in the words the page uses. */
type EditorKind = 'text' | 'number' | 'choice' | 'checkbox'

/** The side a column's values lean to. */
type Alignment = 'start' | 'end'

/** One column of the grid. */
export interface ColumnDefinition {
  readonly id: ColumnId
  /** The column's name, which its header, the live region and the Columns list say. */
  readonly title: string
  /** The editor a cell of the column opens, or `null` for a column whose cells cannot be edited. */
  readonly editor: EditorKind | null
  /** The side its values lean to: numbers lean to the end. */
  readonly align: Alignment
}

/** The data columns, in the order the grid draws them. */
export const COLUMNS: readonly ColumnDefinition[] = [
  {
    id: 'item',
    title: 'Item',
    editor: 'text',
    align: 'start',
  },
  {
    id: 'sku',
    title: 'Code',
    editor: null,
    align: 'start',
  },
  {
    id: 'category',
    title: 'Category',
    editor: 'choice',
    align: 'start',
  },
  {
    id: 'quantity',
    title: 'Quantity',
    editor: 'number',
    align: 'end',
  },
  {
    id: 'price',
    title: 'Unit price',
    editor: 'number',
    align: 'end',
  },
  {
    id: 'inStock',
    title: 'In stock',
    editor: 'checkbox',
    align: 'start',
  },
  {
    id: 'shelf',
    title: 'Shelf',
    editor: 'text',
    align: 'start',
  },
  {
    id: 'note',
    title: 'Note',
    editor: 'text',
    align: 'start',
  },
]

/** The width each data column starts at, in CSS pixels. */
export const DEFAULT_WIDTHS_PX: Readonly<Record<ColumnId, number>> = {
  item: 168,
  sku: 120,
  category: 150,
  quantity: 120,
  price: 130,
  inStock: 120,
  shelf: 110,
  note: 240,
}

/** The height of a body row in CSS pixels: tall enough for a finger, and the one number the row window counts in. */
export const ROW_HEIGHT_PX = 44

/** The height of the header row in CSS pixels. */
export const HEADER_HEIGHT_PX = 44

/** The width of the selection column in CSS pixels: 48 by 44 is a target a finger can press. */
export const SELECT_WIDTH_PX = 48

/** The narrowest a column may be made, in CSS pixels: below it a header holds no 44 px target beside its two handles. */
export const MIN_COLUMN_WIDTH_PX = 96

/** The widest a column may be made, in CSS pixels. */
export const MAX_COLUMN_WIDTH_PX = 480

/** How far Shift and an arrow key resize a column from its header, in CSS pixels. */
export const KEY_RESIZE_STEP_PX = 16

/**
 * The width of the fade at the scroller's right edge while columns lie past it, in CSS pixels (the `w-10` of the fade's
 * classes in `class-names.ts`): a column the keyboard brings into view from the right stops this far from the edge,
 * clear of it.
 */
export const EDGE_FADE_WIDTH_PX = 40

/** How many rows are drawn beyond the ones on screen, on each side, so that a scroll shows no gap. */
export const OVERSCAN_ROWS = 4

/**
 * Finds a column by its id.
 *
 * Every transition of the model and every component calls it to read a column's title and editor.
 *
 * @param columnId - The id of a data column.
 * @returns The column.
 * @throws When no column has the id, which the types rule out.
 *
 * @example
 * ```ts
 * columnById('quantity').title // => 'Quantity'
 * ```
 */
export function columnById(columnId: ColumnId): ColumnDefinition {
  const column = COLUMNS.find((candidate) => candidate.id === columnId)
  // The type of the id names every column, so a missing one is a mistake of the code
  if (column === undefined) {
    throw new Error(`The grid has no column ${columnId}.`)
  }
  return column
}

/**
 * Tells whether a column id is one of the data columns, and not the selection column.
 *
 * @param columnId - A column of the grid.
 * @returns Whether it is a data column.
 *
 * @example
 * ```ts
 * isDataColumn('select') // => false
 * isDataColumn('price') // => true
 * ```
 */
export function isDataColumn(columnId: GridColumnId): columnId is ColumnId {
  return columnId !== 'select'
}

/**
 * Tells whether a text names a column of the grid, which a cell's `data-column-id` is read through.
 *
 * @param text - A text from the page.
 * @returns Whether it is the selection column or a data column.
 *
 * @example
 * ```ts
 * isGridColumnId('price') // => true
 * isGridColumnId('colour') // => false
 * ```
 */
export function isGridColumnId(text: string): text is GridColumnId {
  return text === 'select' || COLUMNS.some((column) => column.id === text)
}

/**
 * Gives the 1-based position of a column among all the columns, hidden ones included, for `aria-colindex`: a grid that
 * hides a column must still tell a screen reader where each shown column stands.
 *
 * @param columnId - A column of the grid.
 * @returns 1 for the selection column, then 2 and up for the data columns in their order.
 *
 * @example
 * ```ts
 * ariaColumnIndex('select') // => 1
 * ariaColumnIndex('item') // => 2
 * ```
 */
export function ariaColumnIndex(columnId: GridColumnId): number {
  return isDataColumn(columnId)
    ? COLUMNS.findIndex((column) => column.id === columnId) + 2
    : 1
}

/** How many columns the grid has when none is hidden, the selection column included: `aria-colcount`. */
export const ARIA_COLUMN_COUNT = COLUMNS.length + 1
