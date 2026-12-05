import { Button } from '@base-ui/react/button'
import { useReducer } from 'react'
import type { CSSProperties, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import {
  CANVAS_CLASS,
  CANVAS_NOTE_CLASS,
  DRAWN_CLASS,
  KIND_WORD_CLASS,
  LAYER_LIST_CLASS,
  LAYER_ROW_CLASS,
  PAGE_CLASS,
  PANEL_CLASS,
  PANEL_TITLE_CLASS,
  SHAPE_ROW_CLASS,
  TITLE_CLASS,
  WORKSPACE_CLASS,
} from './class-names.ts'
import {
  CANVAS_SIZE,
  initialInspectorState,
  inspectorReducer,
  resolveFill,
  selectedLayer,
} from './inspector-model.ts'
import type { InspectorState, Layer } from './inspector-model.ts'
import { InspectorPanel } from './InspectorPanel.tsx'
import { StateKey } from './StateKey.tsx'

/**
 * Works out where a layer is drawn on the canvas, as shares of the canvas for a frame and of its frame for a shape, and
 * what colour and opacity it has. Radius is a length in `cqw`, so that it follows the canvas's width.
 *
 * Called when a frame or a shape is drawn.
 *
 * @param layer - The layer.
 * @param bounds - The size of what the layer stands in: the canvas for a frame, its frame for a shape.
 * @param state - The specimen's state, which holds the tokens' shades.
 * @returns The style of the drawn element.
 *
 * @example
 * ```ts
 * drawnStyle(layer, { width: 960, height: 480 }, state) // => { left: '2.0833%', top: '4.1667%', … }
 * ```
 */
function drawnStyle(
  layer: Layer,
  bounds: { readonly width: number; readonly height: number },
  state: InspectorState,
): CSSProperties {
  return {
    left: `${((layer.x / bounds.width) * 100).toFixed(4)}%`,
    top: `${((layer.y / bounds.height) * 100).toFixed(4)}%`,
    width: `${((layer.w / bounds.width) * 100).toFixed(4)}%`,
    height: `${((layer.h / bounds.height) * 100).toFixed(4)}%`,
    borderRadius: `${((layer.radius / CANVAS_SIZE.width) * 100).toFixed(4)}cqw`,
    backgroundColor: resolveFill(layer.fill, state.shades),
    opacity: layer.opacity / 100,
  }
}

/**
 * Token-aware property inspector: a made-up canvas of three frames with shapes in them, a list of the layers, and an
 * inspector for the chosen layer. Card A is chosen at first. Choosing a layer, in the list or on the canvas, rebuilds the inspector in its fixed
 * order of titled sections (position, layout, size, appearance, fill); a number is a real field that moves the layer as
 * it is typed; a fill bound to a token shows the token's name, and trying another shade of the token changes every layer
 * bound to it at once. Below 768px the three parts stand one above another.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `inspector--token-aware-property-inspector`. The state a specimen starts in makes no difference to the canvas, so it
 * takes no props.
 *
 * @returns The page with the workspace and the key of states.
 *
 * @example
 * ```tsx
 * <TokenInspector />
 * ```
 */
export default function TokenInspector(): ReactElement {
  const [state, dispatch] = useReducer(
    inspectorReducer,
    undefined,
    initialInspectorState,
  )
  const chosen = selectedLayer(state)
  const frames = state.layers.filter((layer) => layer.kind === 'frame')
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <h1 className={TITLE_CLASS}>Slides, three frames</h1>
        <div className={WORKSPACE_CLASS}>
          <section aria-labelledby="layers-title" className={PANEL_CLASS}>
            <h2 className={PANEL_TITLE_CLASS} id="layers-title">
              Layers
            </h2>
            <ul className={LAYER_LIST_CLASS}>
              {frames.map((frame) => (
                <li key={frame.id}>
                  <Button
                    aria-pressed={state.selectedId === frame.id}
                    className={LAYER_ROW_CLASS}
                    data-specimen-start=""
                    onClick={() => {
                      dispatch({
                        type: 'select',
                        id: state.selectedId === frame.id ? null : frame.id,
                      })
                    }}
                  >
                    {frame.name}
                    <span className={KIND_WORD_CLASS}>frame</span>
                  </Button>
                  <ul className={LAYER_LIST_CLASS}>
                    {state.layers
                      .filter((layer) => layer.parentId === frame.id)
                      .map((shape) => (
                        <li key={shape.id}>
                          <Button
                            aria-pressed={state.selectedId === shape.id}
                            className={SHAPE_ROW_CLASS}
                            onClick={() => {
                              dispatch({
                                type: 'select',
                                id:
                                  state.selectedId === shape.id
                                    ? null
                                    : shape.id,
                              })
                            }}
                          >
                            {shape.name}
                            <span className={KIND_WORD_CLASS}>shape</span>
                          </Button>
                        </li>
                      ))}
                  </ul>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="canvas-title" className="min-w-0">
            <h2 className="sr-only" id="canvas-title">
              Canvas
            </h2>
            <div
              aria-hidden="true"
              className={CANVAS_CLASS}
              onClick={() => {
                dispatch({ type: 'select', id: null })
              }}
            >
              {frames.map((frame) => (
                <div
                  className={DRAWN_CLASS}
                  data-selected={state.selectedId === frame.id ? '' : undefined}
                  key={frame.id}
                  onClick={(event) => {
                    event.stopPropagation()
                    dispatch({ type: 'select', id: frame.id })
                  }}
                  style={drawnStyle(frame, CANVAS_SIZE, state)}
                >
                  {state.layers
                    .filter((layer) => layer.parentId === frame.id)
                    .map((shape) => (
                      <div
                        className={DRAWN_CLASS}
                        data-selected={
                          state.selectedId === shape.id ? '' : undefined
                        }
                        key={shape.id}
                        onClick={(event) => {
                          event.stopPropagation()
                          dispatch({ type: 'select', id: shape.id })
                        }}
                        style={drawnStyle(
                          shape,
                          { width: frame.w, height: frame.h },
                          state,
                        )}
                      />
                    ))}
                </div>
              ))}
            </div>
            <p className={CANVAS_NOTE_CLASS} role="status">
              {chosen === undefined
                ? 'Nothing is selected.'
                : `Selected: ${chosen.name}, ${String(chosen.w)} × ${String(chosen.h)}.`}
            </p>
          </section>
          <InspectorPanel dispatch={dispatch} state={state} />
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
