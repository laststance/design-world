import type { SheetState } from './sheet-state.ts'
import type { SheetContents } from './sheet-values.ts'
import { dependentsOf, evaluateSheet } from './sheet-values.ts'

/**
 * Writes one cell's text into the contents, or takes the cell out when the text is blank.
 *
 * @param contents - What each cell holds.
 * @param address - The cell's address.
 * @param text - The new text; a blank text empties the cell.
 * @returns The new contents; the old ones are not changed.
 *
 * @example
 * ```ts
 * withCell({ A1: '4' }, 'B1', '=A1*2') // => { A1: '4', B1: '=A1*2' }
 * withCell({ A1: '4' }, 'A1', '  ') // => {}
 * ```
 */
export function withCell(
  contents: SheetContents,
  address: string,
  text: string,
): SheetContents {
  const rest = Object.fromEntries(
    Object.entries(contents).filter(([key]) => key !== address),
  )
  const trimmed = text.trim()
  return trimmed === '' ? rest : { ...rest, [address]: trimmed }
}

/**
 * Puts new contents into the state: the sheet is worked out again, and the cells that depend on a changed cell (and are
 * not themselves among the changed or the excluded ones) are listed as recalculated.
 *
 * Committing an edit, clearing a block and pasting all call it.
 *
 * @param state - The sheet's state.
 * @param contents - The new contents.
 * @param changed - The addresses of the cells whose text changed.
 * @param excluded - Addresses that never count as recalculated, such as the block a paste just filled.
 * @returns The state with the new contents, the worked-out sheet and the recalculated cells.
 *
 * @example
 * ```ts
 * withContents(initialSheetState(), { A1: '5' }, ['A1'], new Set(['A1'])).sheet.values.get('A1') // => { kind: 'number', value: 5 }
 * ```
 */
export function withContents(
  state: SheetState,
  contents: SheetContents,
  changed: readonly string[],
  excluded: ReadonlySet<string>,
): SheetState {
  const recalculated = [
    ...new Set(changed.flatMap((address) => dependentsOf(contents, address))),
  ].filter((address) => !changed.includes(address) && !excluded.has(address))
  return {
    ...state,
    contents,
    sheet: evaluateSheet(contents),
    recalculated,
  }
}
