import { useLayoutEffect, useRef } from 'react'
import type {
  ClipboardEvent,
  Dispatch,
  FocusEvent,
  KeyboardEvent,
  MouseEvent,
  RefObject,
} from 'react'
import { flushSync } from 'react-dom'

import type { CellEditorProps } from './GridCell.tsx'
import { clipboardTextOf } from './sheet-clipboard.ts'
import { cellElementOf, isEditingPart, keyPressOf } from './sheet-dom.ts'
import { editorKeyAction, gridKeyAction } from './sheet-keys.ts'
import { isBlockSelected } from './sheet-state.ts'
import type { SheetAction, SheetState } from './sheet-state.ts'
import { useSheetPointer } from './use-sheet-pointer.ts'
import type { PointerHandlers } from './use-sheet-pointer.ts'

/** What the grid's element listens to. */
interface GridHandlers extends PointerHandlers {
  readonly onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
  readonly onFocus: () => void
  readonly onBlur: (event: FocusEvent<HTMLElement>) => void
  readonly onMouseDown: (event: MouseEvent<HTMLElement>) => void
  readonly onCopy: (event: ClipboardEvent<HTMLElement>) => void
  readonly onCut: (event: ClipboardEvent<HTMLElement>) => void
  readonly onPaste: (event: ClipboardEvent<HTMLElement>) => void
}

/** What {@link useSheetGrid} gives the grid. */
export interface SheetGridControls {
  /** The element that holds the grid, which the hook finds cells in and scrolls. */
  readonly scrollerRef: RefObject<HTMLDivElement | null>
  /** The hidden text field that the clipboard keys hand the focus to. */
  readonly clipboardProxyRef: RefObject<HTMLTextAreaElement | null>
  /** The grid's handlers. */
  readonly handlers: GridHandlers
  /** The editor of the active cell while the edit began in the cell; `undefined` otherwise. */
  readonly editor: CellEditorProps | undefined
  /** Dispatches an action and, once it is drawn, gives the focus back to the active cell. */
  readonly act: (action: SheetAction) => void
}

/**
 * Tells whether the target of an event is a text field (the cell's editor), whose keys and clipboard events are its own.
 *
 * @param target - The event's target.
 * @returns Whether it is a text field.
 */
function isTextField(target: EventTarget): boolean {
  return target instanceof HTMLInputElement
}

/**
 * Gives the grid its behaviour: the keys of the grid and of the cell editor, the pointer ({@link useSheetPointer}), the
 * clipboard events and the focus that follows the active cell.
 *
 * The grid component calls it once and spreads what it returns over its elements. It keeps the roving focus of the
 * grid: after an action from the grid, the active cell takes the focus once it is drawn, unless an editor has it.
 *
 * @param state - The sheet's state.
 * @param dispatch - The reducer's dispatch.
 * @returns The grid's element ref, its handlers, the active cell's editor and the dispatch that follows with focus.
 *
 * @example
 * ```tsx
 * const grid = useSheetGrid(state, dispatch)
 * return <div ref={grid.scrollerRef} {...grid.handlers} />
 * ```
 */
export function useSheetGrid(
  state: SheetState,
  dispatch: Dispatch<SheetAction>,
): SheetGridControls {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const clipboardProxyRef = useRef<HTMLTextAreaElement>(null)
  const wantsFocus = useRef(false)
  const wantsExtentInView = useRef(false)

  const act = (action: SheetAction): void => {
    wantsFocus.current = true
    dispatch(action)
  }
  const pointer = useSheetPointer(state.isRangeMode, act)

  // Once an action is drawn, the active cell takes the focus, unless an editor is open (it has its own), and a block
  // that a key made grow scrolls its moving corner into view
  useLayoutEffect(() => {
    const followsExtent = wantsExtentInView.current
    wantsExtentInView.current = false
    // An editor that is open has the focus, and a focus asked for before it opened is no longer wanted
    if (state.edit !== null) {
      wantsFocus.current = false
      return
    }
    // A block grown by the keyboard shows its moving corner; a drag never moves the cells under the pointer
    if (followsExtent && isBlockSelected(state)) {
      cellElementOf(scrollerRef.current, state.extent)?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
      })
    }
    // Nothing asked the grid for the focus
    if (!wantsFocus.current) {
      return
    }
    wantsFocus.current = false
    cellElementOf(scrollerRef.current, state.active)?.focus()
  })

  // A copy and a cut put the selection on the clipboard, and the sheet records which of the two it was
  const takeOut = (
    event: ClipboardEvent<HTMLElement>,
    type: 'copy' | 'cut',
  ): void => {
    // Inside the editor a copy or a cut is the editor's own
    if (isTextField(event.target)) {
      return
    }
    const text = clipboardTextOf(state)
    event.clipboardData.setData('text/plain', text)
    event.preventDefault()
    act({ type, text })
  }

  // A browser fires its clipboard events only from a selection or from a field that can be typed in (Firefox fires none
  // from a cell), so the key hands the focus to a hidden field that holds the text, and the browser's own copy, cut or
  // paste then runs there and reaches the grid's handlers
  const handOverToClipboardProxy = (
    event: KeyboardEvent<HTMLElement>,
  ): boolean => {
    const key = event.key.toLowerCase()
    const proxy = clipboardProxyRef.current
    // Only Control or Command with C, X or V, and only while the hidden field is there
    if (
      proxy === null ||
      event.altKey ||
      event.shiftKey ||
      !(event.ctrlKey || event.metaKey) ||
      !['c', 'x', 'v'].includes(key)
    ) {
      return false
    }
    proxy.value = key === 'v' ? '' : clipboardTextOf(state)
    proxy.focus()
    proxy.select()
    // If no clipboard event follows, the focus goes back to the cell
    requestAnimationFrame(() => {
      // The hidden field still has the focus: nothing was copied or pasted
      if (document.activeElement === proxy) {
        cellElementOf(scrollerRef.current, state.active)?.focus()
      }
    })
    return true
  }

  const handlers: GridHandlers = {
    ...pointer,
    onKeyDown: (event) => {
      // The cell editor's keys are its own, and the clipboard keys go through the hidden field
      if (isTextField(event.target) || handOverToClipboardProxy(event)) {
        return
      }
      const action = gridKeyAction(state, keyPressOf(event))
      // A key the grid has no use for stays the browser's (the Tab that leaves, an Escape that leaves the stage)
      if (action === null) {
        return
      }
      // An input method's key is not cancelled, so that the composed text reaches the editor the action opens
      if (event.key !== 'Process') {
        event.preventDefault()
      }
      wantsExtentInView.current = true
      flushSync(() => {
        act(action)
      })
    },
    onFocus: () => {
      // The first focus inside the grid; moving between cells changes nothing
      if (!state.hasFocus) {
        dispatch({ type: 'focus' })
      }
    },
    onBlur: (event) => {
      const next = event.relatedTarget
      // The event's own target is only valid while it is handled, so the grid is kept for the frame that follows
      const grid = event.currentTarget
      // The focus moved to another part of the grid
      if (next instanceof Node && grid.contains(next)) {
        return
      }
      // A cell that is drawn again can drop the focus for a moment: the focus is read once the page has settled
      requestAnimationFrame(() => {
        // The focus did not come back into the grid
        if (!grid.contains(document.activeElement)) {
          dispatch({ type: 'blur' })
        }
      })
    },
    // A press on a cell would move the browser's focus and start a text selection; the grid places the focus itself
    onMouseDown: (event) => {
      // Only a press outside the editor is cancelled, so that the editor keeps its caret
      if (!isTextField(event.target)) {
        event.preventDefault()
      }
    },
    onCopy: (event) => {
      takeOut(event, 'copy')
    },
    onCut: (event) => {
      takeOut(event, 'cut')
    },
    onPaste: (event) => {
      // Inside the editor a paste is the editor's own
      if (isTextField(event.target)) {
        return
      }
      event.preventDefault()
      act({ type: 'paste', text: event.clipboardData.getData('text/plain') })
    },
  }

  const editor: CellEditorProps | undefined =
    state.edit?.origin === 'cell'
      ? {
          draft: state.edit.draft,
          onChange: (draft): void => {
            dispatch({ type: 'change-draft', draft, origin: 'cell' })
          },
          onKeyDown: (event): void => {
            const action = editorKeyAction(state, keyPressOf(event))
            // A key the editor keeps (the caret's, the letters) is not cancelled
            if (action === null) {
              return
            }
            event.preventDefault()
            flushSync(() => {
              act(action)
            })
          },
          onBlur: (event): void => {
            // Moving between the cell's editor and the formula bar leaves the edit open; leaving both finishes it
            if (!isEditingPart(event.relatedTarget)) {
              dispatch({ type: 'commit', then: 'stay' })
            }
          },
        }
      : undefined

  return { scrollerRef, clipboardProxyRef, handlers, editor, act }
}
