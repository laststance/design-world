import { useCallback, useEffect, useRef } from 'react'
import type { ClipboardEvent, Dispatch, KeyboardEvent, RefObject } from 'react'

import { placeCaretAtTextOffset, textOffsetOfCaret } from './caret-position.ts'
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
 * Gives the region the focus when something else has it. An editing command acts on the selection of the page: Chromium and
 * WebKit move the focus to the editing region themselves when a command runs from a toolbar button, and Firefox leaves
 * it on the button. Focusing the region first makes the three alike: the reader's selection is kept, a reader who never
 * clicked in the text gets a caret at its start, and the focus is in the text afterwards, where typing goes on.
 *
 * @param region - The editing region.
 *
 * @example
 * ```ts
 * focusRegion(region) // the region has the focus, with the selection it had
 * ```
 */
function focusRegion(region: HTMLElement): void {
  // A region that has the focus already keeps it, with its caret or its selection
  if (document.activeElement !== region) {
    region.focus()
  }
}

/**
 * Gives the region the focus and leaves every scroller around it where it stood. `preventScroll` asks for that, and
 * WebKit on Linux scrolled the page to the region anyway when the focus followed a real click: Clear note went 173px
 * down from under the mouse that pressed it, 241px under a finger (#850). Each scroller the engine moved is put back in
 * the same task, before a frame is drawn, so no scroll is ever seen.
 *
 * @param region - The editing region.
 *
 * @example
 * ```ts
 * focusRegionInPlace(region) // the region has the focus, and the page has not moved
 * ```
 */
function focusRegionInPlace(region: HTMLElement): void {
  const scrollers: { box: Element; top: number; left: number }[] = []
  // Every box around the region, and the document's own scroller, with where each stands
  for (
    let box: Element | null = region.parentElement;
    box !== null;
    box = box.parentElement
  ) {
    scrollers.push({ box, top: box.scrollTop, left: box.scrollLeft })
  }
  region.focus({ preventScroll: true })
  // A scroller that the engine moved for the focus goes back where it stood
  for (const { box, top, left } of scrollers) {
    // Only a scroller that moved is written, so that the others take no scroll of their own
    if (box.scrollTop !== top || box.scrollLeft !== left) {
      box.scrollTo({ top, left, behavior: 'instant' })
    }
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
      focusRegion(region)
      // A list command moves the text into new blocks, and Chromium leaves the caret at the start of the first one
      const caret = format.isList ? textOffsetOfCaret(region) : null
      runCommand(format.command)
      // A caret is put back at its place in the text; a mark is not, because setting the selection drops the style typed next
      if (caret !== null) {
        placeCaretAtTextOffset(region, caret)
      }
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
      // One character pasted says it in the singular (#957)
      readRegion(
        `Pasted as plain text, ${text.length} ${text.length === 1 ? 'character' : 'characters'}.`,
      )
    },
    clear: (): void => {
      const region = regionRef.current
      // Without a region there is nothing to empty
      if (region === null) {
        return
      }
      region.replaceChildren()
      // The focus comes with no scroll: a browser scrolled the stage's window to the region, and Clear note went 201px
      // down from under the finger that pressed it (#657)
      focusRegionInPlace(region)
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
