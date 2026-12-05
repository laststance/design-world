/**
 * The part of the browser's document that edits: the editing commands. MDN marks them deprecated and no standard has
 * replaced them, yet Chromium, Firefox and WebKit all still ship them, and they are the only way for a page to format
 * the text of a `contenteditable` region and keep the browser's own undo history. The type is written here, with only
 * the two methods the editor uses, so that the page calls the commands in one place.
 */
interface EditingDocument {
  /** Runs an editing command on the current selection; reports whether the browser took it. */
  execCommand: (
    command: string,
    showUserInterface?: boolean,
    value?: string,
  ) => boolean
  /** Asks whether an editing command is on at the selection: bold text, an item of a list. */
  queryCommandState: (command: string) => boolean
}

/**
 * Gives the document as one that edits. It is read when it is used, never when the module loads, because the page is
 * also drawn on a server that has no document.
 *
 * @returns The document.
 */
function editingDocument(): EditingDocument {
  return document
}

/**
 * Runs an editing command on the selection, such as `bold` or `insertUnorderedList`.
 *
 * The editor's toolbar and its keyboard shortcuts call it, and the browser then fires an `input` event on the editing
 * region and keeps the change in its undo history.
 *
 * @param command - The command's name.
 * @param value - The command's argument, for the commands that take one.
 * @returns Whether the browser took the command.
 *
 * @example
 * ```ts
 * runCommand('bold') // => true, and the selected text is bold
 * ```
 */
export function runCommand(command: string, value?: string): boolean {
  return editingDocument().execCommand(command, false, value)
}

/**
 * Asks whether an editing command is on at the selection: the caret in bold text answers `true` for `bold`, and a caret
 * with nothing selected answers for the text typed next.
 *
 * @param command - The command's name.
 * @returns Whether the command is on; `false` where the browser refuses the question.
 *
 * @example
 * ```ts
 * isCommandOn('italic') // => false
 * ```
 */
export function isCommandOn(command: string): boolean {
  try {
    return editingDocument().queryCommandState(command)
  } catch {
    // A browser that does not know the command answers with an error, and the answer is no
    return false
  }
}
