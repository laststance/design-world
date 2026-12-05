import { Button } from '@base-ui/react/button'
import { useEffect, useRef } from 'react'
import type { ChangeEvent, KeyboardEvent, ReactElement } from 'react'

import { isEscapeOfPage } from '../escape-key.ts'

import { nameOf, objectKeyAction } from './canvas-model.ts'
import type {
  CanvasAction,
  CanvasObject,
  ObjectStatus,
} from './canvas-model.ts'
import { objectStyle } from './canvas-style.ts'
import {
  ELLIPSE_CLASS,
  NOTE_CLASS,
  NOTE_EDITOR_CLASS,
  NOTE_FIELD_CLASS,
  NOTE_TEXT_CLASS,
  OBJECT_BASE_CLASS,
  RECTANGLE_CLASS,
  SHAPE_TEXT_CLASS,
} from './class-names.ts'

/** The id of the sentence that tells how to use the canvas; the canvas and each object name it as their description. */
export const HELP_ID = 'canvas-help'

/** The classes that make each kind of object look like itself. */
const KIND_CLASS = {
  note: NOTE_CLASS,
  rectangle: RECTANGLE_CLASS,
  ellipse: ELLIPSE_CLASS,
} as const

/** What {@link CanvasItem} draws, and what it tells the board. */
interface CanvasItemProps {
  readonly object: CanvasObject
  readonly status: ObjectStatus
  /** Whether the note's text is being edited, which swaps the object for a text field. */
  readonly isEditing: boolean
  /** Receives what a key on the object asks for. */
  readonly onAction: (action: CanvasAction) => void
  /** Told when the object takes the focus, so that the canvas can bring it into view. */
  readonly onFocusObject: (id: string) => void
  /** Told each time the text of the note in the field changes. */
  readonly onText: (id: string, text: string) => void
  /** Told when Escape ends the edit: the focus goes back to the note. */
  readonly onFinishEdit: (id: string) => void
  /** Told when the field loses the focus by other means: the edit ends where the focus went. */
  readonly onLeaveEdit: () => void
}

/**
 * Draws one object of the plane: a button that a keyboard moves, selects, edits and deletes and a pointer drags, or,
 * while its text is edited, the field that holds the text. The object stands at its place on the plane and is as large
 * as it is there: the camera scales the layer it is in.
 *
 * The canvas draws one for each object of the board.
 *
 * @param props - The object, its status, whether it is edited and what it tells the board.
 * @returns The object's button, or its text field.
 *
 * @example
 * ```tsx
 * <CanvasItem isEditing={false} object={object} status="rest" onAction={dispatch} … />
 * ```
 */
export function CanvasItem(props: CanvasItemProps): ReactElement {
  // A note being edited is a field; everything else is a button
  if (props.isEditing) {
    return <NoteField {...props} />
  }
  return <ItemButton {...props} />
}

/**
 * Draws an object as a button. It is named after what it is and what it says, is pressed while selected, and is
 * described by the sentence that tells how to use the canvas. Its keys are {@link objectKeyAction}'s.
 *
 * @param props - The same as {@link CanvasItem}.
 * @returns The button.
 */
function ItemButton({
  object,
  status,
  onAction,
  onFocusObject,
}: CanvasItemProps): ReactElement {
  const press = (event: KeyboardEvent<HTMLElement>): void => {
    // Ctrl, Cmd and Alt keep the browser's own shortcuts
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return
    }
    const action = objectKeyAction(event.key, event.shiftKey, object)
    // A key the object does not take goes on to the canvas
    if (action === null) {
      return
    }
    event.preventDefault()
    event.stopPropagation()
    // Holding a key down repeats it: only an arrow goes on moving, the rest act once per press
    if (event.repeat && !event.key.startsWith('Arrow')) {
      return
    }
    onAction(action)
  }
  return (
    <Button
      aria-describedby={HELP_ID}
      aria-label={nameOf(object)}
      aria-pressed={status !== 'rest'}
      className={`${OBJECT_BASE_CLASS} ${KIND_CLASS[object.kind]}`}
      data-kind={object.kind}
      data-object-id={object.id}
      data-status={status}
      style={objectStyle(object)}
      onFocus={() => {
        onFocusObject(object.id)
      }}
      onKeyDown={press}
    >
      <span
        className={object.kind === 'note' ? NOTE_TEXT_CLASS : SHAPE_TEXT_CLASS}
      >
        {object.text}
      </span>
    </Button>
  )
}

/**
 * Draws a note whose text is being edited: a text field in the note's own box and place. It takes the focus when it
 * appears, with the caret at the end. Escape ends the edit and leaves the text as it is, and so does leaving the field.
 *
 * @param props - The same as {@link CanvasItem}.
 * @returns The note's box with its text field.
 */
function NoteField({
  object,
  onText,
  onFinishEdit,
  onLeaveEdit,
}: CanvasItemProps): ReactElement {
  const fieldRef = useRef<HTMLTextAreaElement>(null)

  // The field takes the focus when it appears, with the caret after the text
  useEffect(() => {
    const field = fieldRef.current
    // Before the field is on the page there is no focus to give
    if (field === null) {
      return
    }
    field.focus({ preventScroll: true })
    field.setSelectionRange(field.value.length, field.value.length)
  }, [])

  return (
    <div
      className={NOTE_EDITOR_CLASS}
      data-object-id={object.id}
      data-status="editing"
      style={objectStyle(object)}
    >
      <textarea
        aria-describedby={HELP_ID}
        aria-label="Note text"
        className={NOTE_FIELD_CLASS}
        data-note-field=""
        ref={fieldRef}
        value={object.text}
        onBlur={onLeaveEdit}
        onChange={(event: ChangeEvent<HTMLTextAreaElement>) => {
          onText(object.id, event.currentTarget.value)
        }}
        onKeyDown={(event) => {
          // Escape while an input method composes belongs to the input method
          if (isEscapeOfPage(event.nativeEvent)) {
            event.preventDefault()
            event.stopPropagation()
            onFinishEdit(object.id)
          }
        }}
      />
    </div>
  )
}
