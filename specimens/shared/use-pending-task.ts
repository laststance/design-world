import { useEffect, useEffectEvent } from 'react'

/**
 * Stands in for work that takes a moment (a save, a delete, a transfer): once `isPending` turns on, it calls `onDone`
 * after `delayMs`, and a pending task that is switched off or unmounted first never calls it.
 *
 * The alert dialog and the confirmation dialog call it while their answer is being worked on, so that the reader sees
 * the buttons dim and the label say what is going on before the dialog closes. Nothing real is saved or deleted.
 *
 * @param isPending - Whether the work is running.
 * @param onDone - Called once when the work ends; the latest one passed is the one called.
 * @param delayMs - How long the work takes, in milliseconds.
 *
 * @example
 * ```tsx
 * usePendingTask(state.isWorking, () => dispatch({ type: 'finish' }), 1200)
 * ```
 */
export function usePendingTask(
  isPending: boolean,
  onDone: () => void,
  delayMs: number,
): void {
  // The timer reads the newest callback, so a draw between the start and the end does not restart the work
  const finish = useEffectEvent(onDone)
  useEffect(() => {
    // Nothing runs while nothing is pending
    if (!isPending) {
      return undefined
    }
    const timer = setTimeout(() => {
      finish()
    }, delayMs)
    return (): void => {
      clearTimeout(timer)
    }
  }, [isPending, delayMs])
}
