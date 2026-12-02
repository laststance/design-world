/**
 * Prints how far the plan of the design document is, read from the spec ledger (`spec/ledger/`): the steps that are
 * green in order, the rows by state and by step, and the open rows of the first step that is not green. With `--open`
 * it names the open rows of every step.
 *
 * Run it with `pnpm spec:status`, or `pnpm spec:status --open`.
 */
import { ledgerReport, readLedger } from '../lib/spec-ledger.ts'

const { text, failed } = ledgerReport(readLedger(process.cwd()), {
  everyOpenRow: process.argv.includes('--open'),
})
console.log(text)
// A ledger with a problem counts nothing, and the command says so with its exit code
if (failed) process.exitCode = 1
