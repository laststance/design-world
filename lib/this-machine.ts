/** A port as a person types it: digits alone, so that no name and password (`80@host`) can put another host behind it. */
const PORT_DIGITS = /^\d{1,5}$/u

/**
 * Gives the address of a server on this machine from its port alone. The deployed site bills each request (#1155), so
 * whatever opens pages for a check takes a port and never an address: no value can send it to another host.
 *
 * The walker's settings, a journey's settings and `scripts/specimens/measure-tile-press.ts` call it with the port they were given.
 *
 * @param port - The server's port, as the environment or the command line gave it.
 * @returns The server's origin, with no closing slash.
 * @throws When the port is anything but digits, an address among them.
 *
 * @example
 * ```ts
 * thisMachineAddress('8824') // => 'http://127.0.0.1:8824'
 * thisMachineAddress('80@site.example') // throws
 * ```
 */
export function thisMachineAddress(port: string): string {
  // Whatever is no port could name another host
  if (!PORT_DIGITS.test(port)) {
    throw new Error(
      `"${port}" is no port of this machine. A check opens a local build only: the deployed site bills each request (CLAUDE.md, "Never").`,
    )
  }
  return `http://127.0.0.1:${port}`
}
