import { spawn } from 'node:child_process'
import type { ChildProcessByStdio } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import type { Server } from 'node:net'
import type { Readable } from 'node:stream'
import { setTimeout } from 'node:timers/promises'

import { expect, test } from '@playwright/test'

/**
 * How long a server has to give up on a port that is held: one that serves on the next port never does. A server that
 * gives up does so within a few seconds, and the time ends well inside the test's own 30 seconds, which began before
 * the port was held: the test ends on its own look, not on Playwright's.
 */
const GIVE_UP_TIMEOUT_MS = 15_000

/** What the race between the server's end and the time it has gives when the time runs out first. */
const STILL_SERVING = 'still serving'

/** A preview server a test started: the process of its command, with what it writes. */
type PreviewServer = ChildProcessByStdio<null, Readable, Readable>

/** What the test that runs leaves to its teardown: the listener that holds its port, and the server it started. */
const leftToTeardown: { holders: Server[]; servers: PreviewServer[] } = {
  holders: [],
  servers: [],
}

/**
 * Stops a preview server a test started, with every process its command started, and waits until it has gone.
 *
 * The teardown calls it for each server the test started, whether the test passed, failed or ran out of time.
 *
 * @param server - The server's command, started in a process group of its own.
 */
async function stopServer(server: PreviewServer): Promise<void> {
  // A server that gave up, or whose command never started, has nothing left to stop
  if (
    server.exitCode !== null ||
    server.signalCode !== null ||
    server.pid === undefined
  ) {
    return
  }
  // Its output closes once every process that writes it has ended: pnpm itself ends before the script it runs
  const closed = once(server, 'close')
  // pnpm hands the signal on to the process group of the script it runs
  process.kill(-server.pid, 'SIGTERM')
  await closed
}

// The teardown, not the test, stops the server and lets the port go: Playwright runs it also after a test that ran out
// of time, whose own last lines never run, and a server that took another port would go on serving there
test.afterEach(async () => {
  // Each server a test started is stopped with its whole process group, so that none goes on serving
  for (const server of leftToTeardown.servers.splice(0)) {
    await stopServer(server)
  }
  // Each listener that held a port closes and is waited for, so that no port stays held after the test
  for (const holder of leftToTeardown.holders.splice(0)) {
    const closed = once(holder, 'close')
    holder.close()
    await closed
  }
})

// Each suite's own server must be the one it tests: a preview server that took the next free port without a word, where
// another checkout's server holds its own, would let the suite pass or fail on that other site. The production build
// is there too when this runs: the end-to-end suite builds both sites first
for (const { build, script } of [
  { build: 'review', script: 'preview:review' },
  { build: 'production', script: 'preview' },
]) {
  test(`the ${build} build's preview server stops when its port is held, instead of serving the site on the next one`, async () => {
    // Arrange
    const holder = createServer()
    leftToTeardown.holders.push(holder)
    holder.listen(0, '127.0.0.1')
    await once(holder, 'listening')
    const address = holder.address()
    // A server that listens on a port has an address with that port
    const port =
      typeof address === 'object' && address !== null ? address.port : 0

    // Act
    // A group of its own, so that the teardown can stop a server that does serve with every process its command started
    const server = spawn(
      'pnpm',
      [script, '--host', '127.0.0.1', '--port', String(port)],
      { detached: true, stdio: ['ignore', 'pipe', 'pipe'] },
    )
    leftToTeardown.servers.push(server)
    let output = ''
    server.stdout.on('data', (chunk: Buffer) => {
      output += chunk.toString()
    })
    server.stderr.on('data', (chunk: Buffer) => {
      output += chunk.toString()
    })
    const outcome = await Promise.race([
      once(server, 'exit').then(([code]: unknown[]) => code),
      setTimeout(GIVE_UP_TIMEOUT_MS, STILL_SERVING),
    ])

    // Assert
    expect([
      outcome,
      output.includes(`Port ${String(port)} is already in use`),
    ]).toEqual([1, true])
  })
}
