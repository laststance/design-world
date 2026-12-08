import { useReducer, useRef } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'
import { flushSync } from 'react-dom'

import { AppScreen } from '../shared/AppScreen.tsx'

import { focusObject, showObjectOnPage, viewportSizeOf } from './canvas-dom.ts'
import {
  PHASE_NAMES,
  canvasKeyAction,
  canvasReducer,
  initialCanvasState,
  nextObjectId,
  percentOf,
  phaseOf,
  statusOf,
  zoomStepAction,
} from './canvas-model.ts'
import type { CanvasAction, Size } from './canvas-model.ts'
import { viewportStyle, worldTransform } from './canvas-style.ts'
import { CanvasHeader } from './CanvasHeader.tsx'
import { CanvasItem, HELP_ID } from './CanvasItem.tsx'
import { CanvasToolbar } from './CanvasToolbar.tsx'
import { EMPTY_HINT_CLASS, VIEWPORT_CLASS, WORLD_CLASS } from './class-names.ts'
import { StateKey } from './StateKey.tsx'
import { useCanvasGestures } from './use-canvas-gestures.ts'

/**
 * Whiteboard, the infinite canvas: a viewport onto a plane that has no edge, in a fake application. A mouse drags the
 * empty canvas to pan it, a finger does the same and two fingers pinch it, and the arrow keys pan it while it has the
 * focus. Ctrl or Cmd with the wheel, a pinch, the plus and minus keys and the toolbar's buttons zoom it about a fixed
 * place, and Reset view and Show all bring the camera home or frame every object. Notes and shapes are added at the
 * middle of the view, and each is a Tab stop with a name: a pointer drags it, the arrow keys move it, Space selects it,
 * Enter edits a note's text and Delete removes it. A far-off object that takes the focus is brought into view. A live
 * region says each change, the state is named above the canvas, and a key under it names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `infinite-canvas--whiteboard`.
 * The state a specimen starts in makes no difference to a whiteboard, so it takes no props.
 *
 * @returns The fake application with its toolbar, its canvas and its key.
 *
 * @example
 * ```tsx
 * <Whiteboard />
 * ```
 */
export default function Whiteboard(): ReactElement {
  const [state, dispatch] = useReducer(
    canvasReducer,
    undefined,
    initialCanvasState,
  )
  const viewportRef = useRef<HTMLDivElement>(null)
  const { pointerProps, isKeyboardLast } = useCanvasGestures(
    viewportRef,
    state,
    dispatch,
  )
  const selected = state.objects.find(
    (object) => object.id === state.selectedId,
  )

  const sizeOfViewport = (): Size => viewportSizeOf(viewportRef.current)

  const perform = (action: CanvasAction): void => {
    flushSync(() => {
      dispatch(action)
    })
    // The deleted object had the focus: it goes to the canvas, so that a keyboard reader keeps their place
    if (action.type === 'delete') {
      viewportRef.current?.focus({ preventScroll: true })
    }
  }

  const add = (what: 'note' | 'shape'): void => {
    const id = nextObjectId(state, what)
    // The new object is on the page before the focus goes to it
    flushSync(() => {
      dispatch({ type: 'add', what, viewport: sizeOfViewport() })
    })
    focusObject(viewportRef.current, id)
  }

  const finishEdit = (id: string): void => {
    // The note's button is back on the page before the focus returns to it
    flushSync(() => {
      dispatch({ type: 'edit-end' })
    })
    focusObject(viewportRef.current, id)
  }

  const showFocused = (id: string): void => {
    // A press that brought the focus left the object under the pointer: only a key can focus one out of sight
    if (!isKeyboardLast.current) {
      return
    }
    // The camera moves first, then the page scrolls to what the camera has brought into the viewport
    flushSync(() => {
      dispatch({ type: 'reveal', id, viewport: sizeOfViewport() })
    })
    showObjectOnPage(viewportRef.current, id)
  }

  const pressKey = (event: KeyboardEvent<HTMLElement>): void => {
    // A note's text field keeps every key, and Ctrl, Cmd and Alt keep the browser's own shortcuts
    if (
      event.target instanceof HTMLTextAreaElement ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    ) {
      return
    }
    // Pre-pan the camera on Tab before the browser moves focus so a far-off object stands inside the clipped canvas
    // already and the browser never scrolls the surrounding page down towards its old off-screen position
    if (event.key === 'Tab') {
      const currentId =
        event.target === viewportRef.current
          ? null
          : event.target instanceof Element
            ? event.target
                .closest('[data-object-id]')
                ?.getAttribute('data-object-id')
            : null
      const currentIndex =
        currentId === null || currentId === undefined
          ? -1
          : state.objects.findIndex((object) => object.id === currentId)
      const nextIndex = event.shiftKey ? currentIndex - 1 : currentIndex + 1
      const nextObject = state.objects[nextIndex]
      // Only pre-pan when Tab stays inside the canvas's objects; leaving the canvas proceeds natively
      if (nextObject !== undefined) {
        flushSync(() => {
          dispatch({
            type: 'reveal',
            id: nextObject.id,
            viewport: sizeOfViewport(),
          })
        })
      }
      return
    }
    const action = canvasKeyAction(event.key, event.shiftKey, sizeOfViewport())
    // A key the canvas does not take stays the page's
    if (action === null) {
      return
    }
    event.preventDefault()
    dispatch(action)
  }

  return (
    <AppScreen>
      <div className="flex flex-col gap-4 px-4 py-5 md:px-6">
        <CanvasHeader
          message={state.message}
          objectCount={state.objects.length}
          phaseName={PHASE_NAMES[phaseOf(state)]}
        />
        <CanvasToolbar
          canDelete={selected !== undefined}
          canEdit={selected?.kind === 'note'}
          zoomPercent={percentOf(state.camera.zoom)}
          onAdd={add}
          onDelete={() => {
            perform({ type: 'delete', id: null })
          }}
          onEdit={() => {
            // Edit text is enabled only while a note is selected
            if (selected !== undefined) {
              dispatch({ type: 'edit-start', id: selected.id })
            }
          }}
          onResetView={() => {
            dispatch({ type: 'reset-view' })
          }}
          onShowAll={() => {
            dispatch({ type: 'fit', viewport: sizeOfViewport() })
          }}
          onZoom={(direction) => {
            dispatch(zoomStepAction(direction, sizeOfViewport()))
          }}
        />
        {/* While a note is edited the canvas takes Escape: the stage's frame must not read it as "leave" */}
        <div
          aria-describedby={HELP_ID}
          aria-label="Whiteboard canvas"
          className={VIEWPORT_CLASS}
          data-canvas=""
          data-gesture={state.gesture?.kind}
          data-open={state.editingId === null ? undefined : ''}
          data-specimen-overlay=""
          data-specimen-start=""
          ref={viewportRef}
          role="group"
          style={viewportStyle(state.camera)}
          tabIndex={0}
          onKeyDown={pressKey}
          {...pointerProps}
        >
          <div
            className={WORLD_CLASS}
            data-world=""
            style={{ transform: worldTransform(state.camera) }}
          >
            {state.objects.map((object) => (
              <CanvasItem
                isEditing={state.editingId === object.id}
                key={object.id}
                object={object}
                status={statusOf(state, object.id)}
                onAction={perform}
                onFinishEdit={finishEdit}
                onFocusObject={showFocused}
                onLeaveEdit={() => {
                  dispatch({ type: 'edit-end' })
                }}
                onText={(id, text) => {
                  dispatch({ type: 'edit-text', id, text })
                }}
              />
            ))}
          </div>
          {state.objects.length === 0 ? (
            <p className={EMPTY_HINT_CLASS} data-empty-hint="">
              Nothing on the canvas yet. Use Add note or Add shape.
            </p>
          ) : null}
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
