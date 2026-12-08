import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  acquireRecordingLock,
  assertNothingAnswers,
  stopAndCleanUp,
  stopServerOnSignal,
  waitForOwnServer,
} from './specimen-recording.ts'

/** The build's output, which the script's own preview server hands out. */
const BUILD_OUTPUT = 'dist'

/** How long the script waits for its preview server to answer. */
const SERVER_START_TIMEOUT_MS = 30_000

/** How long the script waits for anything to answer on its port before it starts its own server. */
const PORT_PROBE_TIMEOUT_MS = 2000

/** The pause between two looks for the server. */
const SERVER_POLL_INTERVAL_MS = 250

/** How much of what the server last said is kept for the error of a server that ended. */
const SERVER_WORDS_KEPT = 2000

/**
 * Starts the preview server of the build as the leader of a process group of its own, so that the script can stop the
 * whole tree. The preview keeps the port when it is taken (`strictPort`), so the server either answers on its port or
 * ends.
 *
 * @param projectRoot - The project's folder.
 * @param port - The port the server takes.
 * @returns How the server ended (`null` while it runs), and how to stop it.
 */
function startServer(
  projectRoot: string,
  port: number,
): {
  readonly ended: () => string | null
  readonly stop: () => void
} {
  let words = ''
  let end: string | null = null
  const server = spawn(
    'pnpm',
    ['preview', '--host', '127.0.0.1', '--port', String(port)],
    { cwd: projectRoot, detached: true, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  const keepWords = (chunk: Buffer): void => {
    words = `${words}${chunk.toString()}`.slice(-SERVER_WORDS_KEPT)
  }
  server.stdout.on('data', keepWords)
  server.stderr.on('data', keepWords)
  server.once('error', (error) => {
    end = `It could not start: ${error.message}.`
  })
  server.once('exit', (code) => {
    end = `It left with ${code}, and said:\n${words}`
  })
  return {
    ended: () => end,
    stop: (): void => {
      // A group that has ended has nothing to stop, and its id may be another program's by now
      if (end !== null || server.pid === undefined) {
        return
      }
      // A negative id names the process group the server leads
      process.kill(-server.pid, 'SIGTERM')
    },
  }
}

/**
 * Serves this checkout's build from a preview server of the script's own, and gives its address only once that server
 * hands out a file the script has just put into the build: a server of another checkout that holds the port is never
 * taken for it. It refuses to start while anything answers on the port.
 *
 * The recording of the specimens calls it before it takes a still: what is recorded runs from this checkout's files.
 *
 * @param input - The project's folder and the port the server takes.
 * @returns The server's address, and how to stop it and take the proof file away again.
 * @throws When something answers on the port already, or the server ends or does not answer in time; the server is
 * stopped then.
 *
 * @example
 * ```ts
 * const server = await ownBuildServer({ projectRoot: process.cwd(), port: 8823 })
 * try {
 *   await page.goto(`${server.origin}/specimens/drawer--overlay`)
 * } finally {
 *   server.leave()
 * }
 * ```
 */
export async function ownBuildServer(input: {
  readonly projectRoot: string
  readonly port: number
}): Promise<{ readonly origin: string; readonly leave: () => void }> {
  const origin = `http://127.0.0.1:${input.port}`
  const lockPath = join(
    input.projectRoot,
    BUILD_OUTPUT,
    '.recording-server.lock',
  )
  const releaseLock = acquireRecordingLock(lockPath)
  try {
    await assertNothingAnswers(origin, fetch, PORT_PROBE_TIMEOUT_MS)
  } catch (error) {
    releaseLock()
    throw error
  }
  const token = randomUUID()
  const proofName = `own-server-${token}.txt`
  const proofPath = join(input.projectRoot, BUILD_OUTPUT, proofName)
  writeFileSync(proofPath, token)
  const server = startServer(input.projectRoot, input.port)
  const leave = (): void => {
    stopAndCleanUp(
      () => {
        rmSync(proofPath, { force: true })
      },
      () => {
        stopAndCleanUp(
          () => {
            server.stop()
          },
          () => {
            releaseLock()
          },
        )
      },
    )
  }
  stopServerOnSignal({
    runner: process,
    stop: leave,
    exit: (code) => process.exit(code),
  })
  try {
    await waitForOwnServer({
      address: `${origin}/${proofName}`,
      text: token,
      request: fetch,
      ended: server.ended,
      timeoutMs: SERVER_START_TIMEOUT_MS,
      pauseMs: SERVER_POLL_INTERVAL_MS,
    })
  } catch (error) {
    leave()
    throw error
  }
  return { origin, leave }
}
