import { Button } from '@base-ui/react/button'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { useId, useRef, useState } from 'react'
import type { ActionDispatch, ReactElement, Ref } from 'react'
import { flushSync } from 'react-dom'

import { handFocusWherePressed } from '../shared/hand-focus.ts'
import { holdHeight } from '../shared/hold-height.ts'

import {
  BUTTON_CLASS,
  CHEVRON_CLOSED_CLASS,
  CHEVRON_OPEN_CLASS,
  EMPTY_CLASS,
  ERROR_CLASS,
  FIELD_CLASS,
  FIELD_LABEL_CLASS,
  FILL_ROW_CLASS,
  FINE_PRINT_CLASS,
  INPUT_CLASS,
  INSPECTOR_PANEL_CLASS,
  LAYER_NAME_CLASS,
  PANEL_TITLE_CLASS,
  SECTION_BODY_CLASS,
  SECTION_CLASS,
  SECTION_HEAD_CLASS,
  SEGMENT_CLASS,
  SEGMENT_GROUP_CLASS,
  SWATCH_CLASS,
  TOKEN_CHOICES_CLASS,
  TOKEN_NAME_CLASS,
} from './class-names.ts'
import {
  HEX_RULE,
  isValidHex,
  resolveFill,
  sectionsFor,
  selectedLayer,
  TOKEN_NAMES,
  TOKEN_SHADES,
  tokenUsers,
} from './inspector-model.ts'
import type {
  InspectorAction,
  InspectorState,
  Layer,
  LayoutMode,
  NumberProp,
  SectionId,
} from './inspector-model.ts'
import { NumberField } from './NumberField.tsx'

/** What {@link InspectorPanel} draws. */
interface InspectorPanelProps {
  /** The specimen's state. */
  readonly state: InspectorState
  /** Sends what the reader did to the reducer. */
  readonly dispatch: ActionDispatch<[action: InspectorAction]>
}

/** What {@link HexField} draws. */
interface HexFieldProps {
  /** The colour the layer has now. */
  readonly value: string
  /** Called with a colour each time the text is a whole one. */
  readonly onValue: (hex: string) => void
  /** The text box, for the fill section to focus once a detach has put the field in the token's place. */
  readonly ref?: Ref<HTMLInputElement>
}

/** The titles of the sections. */
const SECTION_TITLES: Readonly<Record<SectionId, string>> = {
  position: 'Position',
  layout: 'Layout',
  size: 'Size',
  appearance: 'Appearance',
  fill: 'Fill',
}

/** The choices of the layout, with the words of each. */
const LAYOUT_CHOICES: readonly {
  readonly value: LayoutMode
  readonly label: string
}[] = [
  { value: 'free', label: 'Free' },
  { value: 'column', label: 'Down' },
  { value: 'row', label: 'Across' },
]

/** The numbers of each section that has fields, with the words of each field. */
const NUMBER_FIELDS: Readonly<
  Record<
    'position' | 'size' | 'appearance',
    readonly { readonly prop: NumberProp; readonly label: string }[]
  >
> = {
  position: [
    { prop: 'x', label: 'X' },
    { prop: 'y', label: 'Y' },
  ],
  size: [
    { prop: 'w', label: 'Width' },
    { prop: 'h', label: 'Height' },
  ],
  appearance: [
    { prop: 'opacity', label: 'Opacity' },
    { prop: 'radius', label: 'Radius' },
  ],
}

/**
 * A field for the colour of a plain fill. It keeps the text the reader is typing and gives the layer a colour only when
 * the text is a hash and six digits; until then the field says what is wrong, and leaving it puts the layer's own colour
 * back.
 *
 * Drawn by {@link InspectorPanel} in the fill section of a layer with no token.
 *
 * @param props - The layer's colour and the handler.
 * @returns The labelled input, and the error beneath it while the text is not a colour.
 *
 * @example
 * ```tsx
 * <HexField onValue={setHex} value="#1f3d36" />
 * ```
 */
function HexField({ value, onValue, ref }: HexFieldProps): ReactElement {
  const id = useId()
  const [draft, setDraft] = useState(value)
  const [seen, setSeen] = useState(value)
  // The layer's colour changed under the field: the text follows it
  if (seen !== value) {
    setSeen(value)
    setDraft(value)
  }
  const isWrong = !isValidHex(draft)
  return (
    <>
      <div className={`${FIELD_CLASS} col-span-2`}>
        <label className={FIELD_LABEL_CLASS} htmlFor={id}>
          Colour
        </label>
        <input
          aria-describedby={isWrong ? `${id}-error` : undefined}
          aria-invalid={isWrong}
          className={INPUT_CLASS}
          id={id}
          onBlur={() => {
            setDraft(value)
          }}
          onChange={(event) => {
            const text = event.currentTarget.value
            setDraft(text)
            // Only a whole colour reaches the layer
            if (isValidHex(text)) {
              onValue(text)
            }
          }}
          ref={ref}
          type="text"
          value={draft}
        />
      </div>
      {isWrong ? (
        <p className={ERROR_CLASS} id={`${id}-error`}>
          {HEX_RULE}
        </p>
      ) : null}
    </>
  )
}

/**
 * The fields of the fill section: a fill bound to a token shows the token's name, its present shade and how many layers
 * use it, with a button to detach it and another to try the token's next shade; a plain fill shows its colour in a field
 * and one button for each token to bind. Detach goes with the token it takes off, and the colour field that takes its
 * place takes the focus; a token's button goes with the colour it binds, and Detach takes the focus (issue #626), with
 * the keyboard's ring only after a key.
 *
 * Drawn by {@link InspectorPanel} in the fill section.
 *
 * @param props - The chosen layer, the specimen's state and its dispatch.
 * @returns The fields.
 *
 * @example
 * ```tsx
 * <FillFields dispatch={dispatch} layer={layer} state={state} />
 * ```
 */
function FillFields({
  layer,
  state,
  dispatch,
}: InspectorPanelProps & { readonly layer: Layer }): ReactElement {
  const colour = resolveFill(layer.fill, state.shades)
  const colourFieldRef = useRef<HTMLInputElement>(null)
  const detachRef = useRef<HTMLButtonElement>(null)
  // A fill bound to a token says the token's name and not its colour
  if (layer.fill.kind === 'token') {
    const { token } = layer.fill
    const users = tokenUsers(state, token)
    return (
      <>
        <div className={FILL_ROW_CLASS}>
          <span
            aria-hidden="true"
            className={SWATCH_CLASS}
            style={{ backgroundColor: colour }}
          />
          <span className={TOKEN_NAME_CLASS}>{token}</span>
          <Button
            className={BUTTON_CLASS}
            onClick={() => {
              flushSync(() => {
                dispatch({ type: 'detachFill', id: layer.id })
              })
              // Detach goes with the token: the colour field that takes its place takes the focus, never the page body
              handFocusWherePressed(colourFieldRef.current)
            }}
            ref={detachRef}
          >
            Detach
          </Button>
        </div>
        <p className={FINE_PRINT_CLASS}>
          Token value {colour}, shade {String(state.shades[token] + 1)} of{' '}
          {String(TOKEN_SHADES[token].length)}.{' '}
          {/* One layer reads in the singular, and its verb with it */}
          {users === 1 ? '1 layer uses it.' : `${String(users)} layers use it.`}
        </p>
        <Button
          className={`${BUTTON_CLASS} col-span-2`}
          onClick={() => {
            dispatch({ type: 'nextShade', token })
          }}
        >
          Try another shade
        </Button>
      </>
    )
  }
  return (
    <>
      <div className={FILL_ROW_CLASS}>
        <span
          aria-hidden="true"
          className={SWATCH_CLASS}
          style={{ backgroundColor: colour }}
        />
        <span className={TOKEN_NAME_CLASS}>{colour}</span>
      </div>
      <HexField
        onValue={(hex) => {
          dispatch({ type: 'setHex', id: layer.id, hex })
        }}
        ref={colourFieldRef}
        value={layer.fill.hex}
      />
      <p className={FINE_PRINT_CLASS}>Bind the fill to a token:</p>
      <div className={TOKEN_CHOICES_CLASS}>
        {TOKEN_NAMES.map((token) => (
          <Button
            className={BUTTON_CLASS}
            key={token}
            onClick={() => {
              flushSync(() => {
                dispatch({ type: 'bindToken', id: layer.id, token })
              })
              // A token's button goes with the colour it binds: Detach in its place takes the focus, never the page body
              handFocusWherePressed(detachRef.current)
            }}
          >
            {token}
          </Button>
        ))}
      </div>
    </>
  )
}

/**
 * The fields of one section of the inspector.
 *
 * Drawn by {@link InspectorPanel} under each section's header while the section is open.
 *
 * @param props - The section, the chosen layer, the specimen's state and its dispatch.
 * @returns The fields of the section.
 *
 * @example
 * ```tsx
 * <SectionFields dispatch={dispatch} layer={layer} section="position" state={state} />
 * ```
 */
function SectionFields({
  section,
  layer,
  state,
  dispatch,
}: InspectorPanelProps & {
  readonly section: SectionId
  readonly layer: Layer
}): ReactElement {
  // Each section has its own fields
  switch (section) {
    case 'layout': {
      return (
        <>
          <RadioGroup
            aria-label="Layout direction"
            className={SEGMENT_GROUP_CLASS}
            onValueChange={(next: LayoutMode) => {
              dispatch({ type: 'setLayout', id: layer.id, layout: next })
            }}
            value={layer.layout}
          >
            {LAYOUT_CHOICES.map((choice) => (
              <Radio.Root
                className={SEGMENT_CLASS}
                key={choice.value}
                value={choice.value}
              >
                {choice.label}
              </Radio.Root>
            ))}
          </RadioGroup>
          <NumberField
            label="Gap"
            onValue={(value) => {
              dispatch({ type: 'setNumber', id: layer.id, prop: 'gap', value })
            }}
            value={layer.gap}
          />
        </>
      )
    }
    case 'fill': {
      return <FillFields dispatch={dispatch} layer={layer} state={state} />
    }
    case 'position':
    case 'size':
    case 'appearance': {
      return (
        <>
          {NUMBER_FIELDS[section].map((field) => (
            <NumberField
              key={field.prop}
              label={field.label}
              onValue={(value) => {
                dispatch({
                  type: 'setNumber',
                  id: layer.id,
                  prop: field.prop,
                  value,
                })
              }}
              value={layer[field.prop]}
            />
          ))}
        </>
      )
    }
  }
}

/**
 * The inspector: the properties of the chosen layer in titled sections, always in the same order (position, layout,
 * size, appearance, fill). Each section's header folds it. Choosing another layer rebuilds the panel for it, and while
 * nothing is chosen the panel says so. A fill bound to a token shows the token's name, which is what the layer means,
 * beside the colour that the token gives it now.
 *
 * Drawn at the right of the canvas by {@link TokenInspector}.
 *
 * @param props - The specimen's state and its dispatch.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <InspectorPanel dispatch={dispatch} state={state} />
 * ```
 */
export function InspectorPanel({
  state,
  dispatch,
}: InspectorPanelProps): ReactElement {
  const layer = selectedLayer(state)
  const panelRef = useRef<HTMLElement>(null)
  // With nothing chosen the panel says so and says where to start
  if (layer === undefined) {
    return (
      <section
        aria-labelledby="inspector-title"
        className={INSPECTOR_PANEL_CLASS}
      >
        <h2 className={PANEL_TITLE_CLASS} id="inspector-title">
          Properties
        </h2>
        <p className={EMPTY_CLASS}>
          Nothing is selected. Choose a layer in the list, or a shape on the
          canvas.
        </p>
      </section>
    )
  }
  return (
    <section
      aria-labelledby="inspector-title"
      className={INSPECTOR_PANEL_CLASS}
      ref={panelRef}
    >
      <h2 className={PANEL_TITLE_CLASS} id="inspector-title">
        Properties
      </h2>
      <p className={LAYER_NAME_CLASS}>
        {layer.name}, {layer.kind === 'frame' ? 'frame' : 'shape'}
      </p>
      {sectionsFor(layer).map((section) => {
        const isOpen = !state.closedSections.includes(section)
        return (
          <section
            aria-labelledby={`${section}-head`}
            className={SECTION_CLASS}
            key={section}
          >
            <h3 id={`${section}-head`}>
              <Button
                aria-controls={`${section}-body`}
                aria-expanded={isOpen}
                className={SECTION_HEAD_CLASS}
                onClick={() => {
                  // A fold makes the panel shorter: it keeps its height, so that a page at its end does not slide under the pointer
                  holdHeight(panelRef.current)
                  dispatch({ type: 'toggleSection', section })
                }}
              >
                {SECTION_TITLES[section]}
                <span
                  aria-hidden="true"
                  className={isOpen ? CHEVRON_OPEN_CLASS : CHEVRON_CLOSED_CLASS}
                />
              </Button>
            </h3>
            {isOpen ? (
              <div className={SECTION_BODY_CLASS} id={`${section}-body`}>
                <SectionFields
                  dispatch={dispatch}
                  layer={layer}
                  section={section}
                  state={state}
                />
              </div>
            ) : null}
          </section>
        )
      })}
    </section>
  )
}
