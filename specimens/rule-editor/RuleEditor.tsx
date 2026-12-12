import { Button } from '@base-ui/react/button'
import { useReducer, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { flushSync } from 'react-dom'

import { AppScreen } from '../shared/AppScreen.tsx'
import { useHeldRooms } from '../shared/use-held-rooms.ts'

import {
  CAPTION_CLASS,
  EMPTY_RULES_CLASS,
  EXAMPLES_ROW_CLASS,
  OUTPUT_GRID_CLASS,
  PANEL_CLASS,
  PANEL_HEADING_CLASS,
  TEXT_BUTTON_CLASS,
} from './class-names.ts'
import { DOCUMENTS } from './documents.ts'
import {
  editorReducer,
  focusKeyAfterAction,
  initialEditorState,
  phaseOf,
} from './editor-state.ts'
import type { EditorAction } from './editor-state.ts'
import { EXAMPLE_IDS, EXAMPLES } from './examples.ts'
import { GroupBlock } from './GroupBlock.tsx'
import { PlusIcon } from './icons.tsx'
import { PortalContainerContext } from './portal-container.ts'
import { focusControl } from './rule-dom.ts'
import {
  countConditions,
  filterDocuments,
  groupNumbers,
  MAX_RULES,
  rowNumbers,
} from './rule-model.ts'
import { Results, Sentence } from './RuleOutput.tsx'
import { StateKey } from './StateKey.tsx'

/**
 * Rule editor, Smart folder rules: the rows that tell a smart folder which files belong in it, in a fake application. Each
 * row holds three controls, a pop-up for what to test, a second for how to compare it and a field for what to compare
 * it with, then a minus and a plus; a group above the
 * rows says whether all, any or none of them must match, and rows can be grouped inside it. The list of files under
 * the rows follows every change, a plain sentence says what the rules mean, and a live region says what each action did and
 * how many files match. Everything works by mouse, by keyboard (the pop-ups are Base UI selects) and by finger.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `rule-editor--smart-folder`. The
 * state a specimen starts in makes no difference to the editor, so it takes no props.
 *
 * @returns The fake application with its editor, its results and its key.
 *
 * @example
 * ```tsx
 * <RuleEditor />
 * ```
 */
export default function RuleEditor(): ReactElement {
  const [state, dispatch] = useReducer(
    editorReducer,
    undefined,
    initialEditorState,
  )
  const rootRef = useRef<HTMLDivElement>(null)
  const [popUpContainer, setPopUpContainer] = useState<HTMLElement | null>(null)
  const { rooms, holdRoom, clearRooms, boxProps } = useHeldRooms()
  const { rule } = state
  const files = filterDocuments(rule, DOCUMENTS)
  const view = {
    rule,
    rowNumbers: rowNumbers(rule),
    groupNumbers: groupNumbers(rule),
    onAction: act,
    rooms,
    holdRoom,
  }

  /**
   * Applies an action and, when it adds or removes a row, puts focus on the control that should have it: the page is
   * drawn first, because the new row is not there to focus before.
   *
   * @param action - What the reader did.
   */
  function act(action: EditorAction): void {
    // Switching to another example replaces the whole rule tree, so drop any held rooms
    if (action.type === 'load-example') {
      clearRooms()
    }
    const focusKey = focusKeyAfterAction(state, action)
    // An edit that moves no focus is applied as it comes
    if (focusKey === null) {
      dispatch(action)
      return
    }
    // The new rows are on the page before focus goes to one of them
    flushSync(() => {
      dispatch(action)
    })
    focusControl(rootRef.current, focusKey)
  }

  return (
    <AppScreen>
      <PortalContainerContext value={popUpContainer}>
        <div className="flex flex-col gap-5 px-4 py-5 md:px-6" ref={rootRef}>
          <header className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold text-neutral-50">
              Smart folder rules
            </h1>
            <p data-specimen-intro className="text-sm text-neutral-300">
              Choose what a file must be to appear in this folder. The files
              below follow every change you make.
            </p>
          </header>
          <div className="min-h-24 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2 sm:min-h-20">
            <p className="text-xs text-neutral-300">
              State:{' '}
              <strong
                className="font-semibold text-neutral-50"
                data-rule-phase=""
              >
                {phaseOf(rule)}
              </strong>
            </p>
            <p className="mt-1 text-sm text-neutral-100" role="status">
              {state.message}
            </p>
          </div>
          <section aria-labelledby="examples-heading">
            <h2
              className="mb-2 text-sm font-semibold text-neutral-50"
              id="examples-heading"
            >
              Start from
            </h2>
            <div className={EXAMPLES_ROW_CLASS}>
              {EXAMPLE_IDS.map((example) => (
                <Button
                  className={TEXT_BUTTON_CLASS}
                  data-example={example}
                  key={example}
                  onClick={() => {
                    act({ type: 'load-example', example })
                  }}
                >
                  {EXAMPLES[example].label}
                </Button>
              ))}
            </div>
          </section>
          <section
            aria-labelledby="rules-heading"
            className={PANEL_CLASS}
            data-editor=""
            {...boxProps}
          >
            <h2 className={`${PANEL_HEADING_CLASS} mb-3`} id="rules-heading">
              Rules
            </h2>
            {rule.children.length === 0 ? (
              <div className={EMPTY_RULES_CLASS} data-empty-rules="">
                <p>No rules yet, so every file is shown.</p>
                <Button
                  className={TEXT_BUTTON_CLASS}
                  data-focus-key="root:add"
                  data-specimen-start=""
                  onClick={() => {
                    act({ type: 'add-rule-to-group', groupId: rule.id })
                  }}
                >
                  <PlusIcon />
                  Add a rule
                </Button>
              </div>
            ) : (
              <GroupBlock group={rule} view={view} />
            )}
            <p className={CAPTION_CLASS}>
              {countConditions(rule)} of {MAX_RULES} rules used.
            </p>
          </section>
          <div className={OUTPUT_GRID_CLASS}>
            <Results files={files} />
            <Sentence rule={rule} />
          </div>
          <StateKey />
          {/* The lists of the pop-ups are drawn here, inside the page's landmark */}
          <div className="contents" ref={setPopUpContainer} />
        </div>
      </PortalContainerContext>
    </AppScreen>
  )
}
