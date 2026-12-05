import { useCallback, useEffect, useRef } from 'react'
import type { ClipboardEvent, Dispatch, KeyboardEvent, RefObject } from 'react'

import {
  formatForShortcut,
  isDocumentEmpty,
  keptDocumentOf,
  marksFrom,
  sentenceForToggle,
} from './document-model.ts'
import type { Format } from './document-model.ts'
import { isCommandOn, runCommand } from './editing-document.ts'
import { SAMPLE_HTML } from './editor-state.ts'
import type { EditorAction } from './editor-state.ts'

/** What {@link useEditorCommands} gives the editor's parts. */
interface EditorCommands {
  /** The editing region, which the commands act in. */
  readonly regionRef: RefObject<HTMLDivElement | null>
  /** Switches a format at the caret, from a toolbar button. */
  readonly applyFormat: (format: Format) => void
  /** Reads the region after an edit: whether it is empty, the document it keeps, and the marks at the caret. */
  readonly readRegion: () => void
  /** Takes a key down in the region: the shortcuts Ctrl or Cmd with B, I and U. */
  readonly pressKey: (event: KeyboardEvent<HTMLDivElement>) => void
  /** Takes a paste in the region and puts its text in as plain text. */
  readonly paste: (event: ClipboardEvent<HTMLDivElement>) => void
  /** Empties the region, so that the placeholder shows. */
  readonly clear: () => void
  /** Puts the sample note back in the region. */
  readonly loadSample: () => void
}

/**
 * Puts the caret in the region when it is somewhere else: an editing command acts on the selection of the page, so a
 * button pressed before the reader ever clicked in the text would act on nothing.
 *
 * @param region - The editing region.
 *
 * @example
 * ```ts
 * placeCaretIn(region) // the region has the focus and a caret
 * ```
 */
function placeCaretIn(region: HTMLElement): void {
  const anchor = document.getSelection()?.anchorNode ?? null
  // A selection already inside the region is the reader's: it is left where it is
  if (anchor === null || !region.contains(anchor)) {
    region.focus()
  }
}

/**
 * Gives the editor everything it does to its editing region: formatting at the caret by the browser's editing
 * commands, the shortcuts Ctrl or Cmd with B, I and U, a paste that is kept as plain text, clearing, loading the sample,
 * and reading the region after each of them for the placeholder, the kept document and the toolbar's buttons.
 *
 * The caret's marks are read when the browser says the selection changed, so that the buttons follow the caret as it
 * moves through bold, italic or underlined text and into a list. The editor calls it once.
 *
 * @param dispatch - The reducer's dispatch.
 * @returns The region's ref and the commands.
 *
 * @example
 * ```tsx
 * const { regionRef, applyFormat } = useEditorCommands(dispatch)
 * ```
 */
export function useEditorCommands(
  dispatch: Dispatch<EditorAction>,
): EditorCommands {
  const regionRef = useRef<HTMLDivElement>(null)

  const readMarks = useCallback((): void => {
    dispatch({ type: 'marks', marks: marksFrom(isCommandOn) })
  }, [dispatch])

  const readRegion = useCallback(
    (message?: string): void => {
      const region = regionRef.current
      // A region that is not on the page has nothing to read
      if (region === null) {
        return
      }
      dispatch({
        type: 'content',
        isEmpty: isDocumentEmpty(region),
        kept: keptDocumentOf(region),
        message,
      })
      readMarks()
    },
    [dispatch, readMarks],
  )

  useEffect(() => {
    const followCaret = (): void => {
      const anchor = document.getSelection()?.anchorNode ?? null
      // A selection somewhere else on the page says nothing about the region's marks
      if (anchor !== null && regionRef.current?.contains(anchor) === true) {
        readMarks()
      }
    }
    document.addEventListener('selectionchange', followCaret)
    return (): void => {
      document.removeEventListener('selectionchange', followCaret)
    }
  }, [readMarks])

  const applyFormat = useCallback(
    (format: Format): void => {
      const region = regionRef.current
      // A region that is not on the page cannot be formatted
      if (region === null) {
        return
      }
      placeCaretIn(region)
      runCommand(format.command)
      const marks = marksFrom(isCommandOn)
      readRegion(sentenceForToggle(format, marks[format.id]))
    },
    [readRegion],
  )

  return {
    regionRef,
    applyFormat,
    readRegion: (): void => {
      readRegion()
    },
    pressKey: (event): void => {
      const format = formatForShortcut(event.nativeEvent)
      // A key that is not the editor's shortcut keeps its own meaning
      if (format === null) {
        return
      }
      event.preventDefault()
      applyFormat(format)
    },
    paste: (event): void => {
      const text = event.clipboardData.getData('text/plain')
      // A clipboard with no text, a picture alone, has nothing the region keeps
      if (text === '') {
        return
      }
      event.preventDefault()
      runCommand('insertText', text)
      readRegion(`Pasted as plain text, ${text.length} characters.`)
    },
    clear: (): void => {
      const region = regionRef.current
      // Without a region there is nothing to empty
      if (region === null) {
        return
      }
      region.replaceChildren()
      region.focus()
      readRegion('Note cleared. The placeholder shows.')
    },
    loadSample: (): void => {
      const region = regionRef.current
      // Without a region there is nothing to fill
      if (region === null) {
        return
      }
      // The parser reads the sample into a document of its own, and its nodes move into the region
      const sample = new DOMParser().parseFromString(SAMPLE_HTML, 'text/html')
      region.replaceChildren(...sample.body.childNodes)
      readRegion('Sample note loaded.')
    },
  }
}
