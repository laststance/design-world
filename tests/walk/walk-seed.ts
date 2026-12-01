/**
 * Makes a generator of whole numbers below a limit, the same numbers for the same seed, so that a sample of walks is the
 * same in every run and every engine.
 *
 * The walk of the model (`walk.spec.ts`) and the walk of steps that cross each other (`cross.spec.ts`) choose with it.
 *
 * @param seed - Where it starts.
 * @returns A function that gives the next number below a limit.
 *
 * @example
 * ```ts
 * const next = seededChoices(20261130)
 * next(16) // => a whole number from 0 to 15, the same one in every run
 * ```
 */
export function seededChoices(seed: number): (limit: number) => number {
  let state = seed
  return (limit) => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296
    // The low bits of such a generator repeat soon, so the high ones choose
    return Math.floor(state / 65_536) % limit
  }
}
