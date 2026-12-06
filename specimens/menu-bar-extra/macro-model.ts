/** The four phases a made-up macro player can be in. */
export const PHASES = ['playing', 'waiting', 'stopped', 'idle'] as const

/** One phase of the macro player. */
export type MacroPhase = (typeof PHASES)[number]

/** What can happen to the macro player. */
type MacroAction =
  | { readonly type: 'set'; readonly phase: MacroPhase }
  | { readonly type: 'stop' }
  | { readonly type: 'clear' }
  | { readonly type: 'answer' }

/** The words that name each phase, which every layout says in text, so that a colour or a glyph never stands alone. */
export const PHASE_WORDS: Readonly<Record<MacroPhase, string>> = {
  playing: 'Playing',
  waiting: 'Waiting for you',
  stopped: 'Stopped',
  idle: 'Idle',
}

/** The line of the status bar that says what the macro is doing in each phase. */
export const PHASE_STATUS_LINE: Readonly<Record<MacroPhase, string>> = {
  playing: 'Step 3 of 8 · Renaming invoices',
  waiting: 'Step 3 of 8 · Which folder should the invoices go to?',
  stopped: 'Stopped at step 3 · Nothing was moved',
  idle: 'No macro is running',
}

/**
 * Moves the macro player from one phase to the next. Stop works only while it plays or waits; "clear" takes a stopped
 * macro back to idle; "answer" lets a waiting macro play on; "set" jumps to any phase, which the simulation switch uses.
 *
 * The layouts of the menu bar extra entry call it through their shared desk.
 *
 * @param phase - The phase now.
 * @param action - What happened.
 * @returns The phase after it; the same phase when the action does not apply to it.
 *
 * @example
 * ```ts
 * macroReducer('playing', { type: 'stop' }) // => 'stopped'
 * macroReducer('idle', { type: 'stop' }) // => 'idle'
 * ```
 */
export function macroReducer(
  phase: MacroPhase,
  action: MacroAction,
): MacroPhase {
  // Each action moves the phase in its own way
  switch (action.type) {
    case 'set':
      return action.phase
    case 'stop':
      return phase === 'playing' || phase === 'waiting' ? 'stopped' : phase
    case 'clear':
      return phase === 'stopped' ? 'idle' : phase
    case 'answer':
      return phase === 'waiting' ? 'playing' : phase
  }
}

/**
 * Tells whether a phase is one the macro is still working in, so that a stop control has something to stop.
 *
 * @param phase - The phase.
 * @returns Whether the macro plays or waits.
 *
 * @example
 * ```ts
 * isStoppable('waiting') // => true
 * isStoppable('idle') // => false
 * ```
 */
export function isStoppable(phase: MacroPhase): boolean {
  return phase === 'playing' || phase === 'waiting'
}
