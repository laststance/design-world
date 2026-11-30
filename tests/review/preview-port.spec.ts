import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { setTimeout } from 'node:timers/promises'

import { expect, test } from '@playwright/test'

/** How long a server has to give up on a port that is held: one that serves on the next port never does. */
const GIVE_UP_TIMEOUT_MS = 30_000

/** What the race between the server's end and the time it has gives when the time runs out first. */
const STILL_SERVING = 'still serving'

// Each suite's own server must be the one it tests: a preview server that took the next free port without a word, where
// another checkout's server holds its own, would let the suite pass or fail on that other site. The production build
// is there too when this runs: the end-to-end suite builds both sites first
for (const { build, script } of [
  { build: 'review', script: 'preview:review' },
  { build: 'production', script: 'preview' },
]) {
  test(`the ${build} build's preview server stops when its port is held, instead of serving the site on the next one`, async () => {
    // Arrange
    const holder = createServer().listen(0, '127.0.0.1')
    await once(holder, 'listening')
    const address = holder.address()
    // A server that listens on a port has an address with that port
    const port =
      typeof address === 'object' && address !== null ? address.port : 0

    // Act
    // A group of its own, so that a server that does serve can be stopped with every process its command started
    const server = spawn(
      'pnpm',
      [script, '--host', '127.0.0.1', '--port', String(port)],
      { detached: true, stdio: ['ignore', 'pipe', 'pipe'] },
    )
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
    // A server that serves on another port is stopped, with the command around it
    if (outcome === STILL_SERVING && server.pid !== undefined) {
      process.kill(-server.pid, 'SIGTERM')
    }
    holder.close()

    // Assert
    expect([
      outcome,
      output.includes(`Port ${String(port)} is already in use`),
    ]).toEqual([1, true])
  })
}
