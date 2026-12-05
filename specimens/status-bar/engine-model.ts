/** Whether the made-up engine is stopped, on its way up or running. */
export type EnginePhase = 'stopped' | 'starting' | 'running'

/** One service of the made-up engine, with the figures it adds to the bar while it runs. */
interface Service {
  /** The service's id. */
  readonly id: string
  /** The service's name, as the table writes it. */
  readonly name: string
  /** The port the service answers on. */
  readonly port: string
  /** The share of the processor it takes while it runs, in percent. */
  readonly cpuPercent: number
  /** The memory it takes while it runs, in megabytes. */
  readonly memoryMb: number
  /** Whether the reader asked for it to run; it runs only while the engine does too. */
  readonly isOn: boolean
}

/** What the specimen holds: the engine's phase, its services, and whether the table lists the running ones only. */
interface EngineState {
  /** The engine's phase. */
  readonly phase: EnginePhase
  /** The services, in the order the table lists them. */
  readonly services: readonly Service[]
  /** Whether the table leaves out the services that are not running. */
  readonly onlyRunning: boolean
}

/** What a reader or the clock can do. */
type EngineAction =
  | { readonly type: 'startEngine' }
  | { readonly type: 'engineStarted' }
  | { readonly type: 'stopEngine' }
  | { readonly type: 'toggleService'; readonly id: string }
  | { readonly type: 'onlyRunning'; readonly value: boolean }

/** The figures of the bar, written for a reader. */
interface Figures {
  /** The memory in use against its limit, or `--` while the engine is not running. */
  readonly memory: string
  /** The processor in use, or `--` while the engine is not running. */
  readonly cpu: string
  /** The disk in use against its limit; the disk keeps its figure while the engine is stopped. */
  readonly disk: string
  /** Whether the memory in use is near its limit. */
  readonly isMemoryHigh: boolean
}

/** The memory the made-up engine may use, in megabytes. */
const MEMORY_LIMIT_MB = 4096

/** The memory the engine itself takes while it runs, in megabytes. */
const ENGINE_MEMORY_MB = 320

/** The processor the engine itself takes while it runs, in percent. */
const ENGINE_CPU_PERCENT = 0.3

/** The share of the memory limit from which the bar says the memory is high. */
const HIGH_MEMORY_SHARE = 0.85

/** The disk the engine may use, in gigabytes, and what it has used. */
const DISK_LIMIT_GB = 40

/** The disk the engine has used, in gigabytes. */
const DISK_USED_GB = 3.4

/** How long the engine takes to come up, in milliseconds. */
export const START_DELAY_MS = 1200

/** The version the bar shows at its far end. */
export const VERSION_LABEL = 'v2.8.1'

/** The made-up services: two run at first, and one of them is heavy enough to fill the memory with the others. */
const FIRST_SERVICES: readonly Service[] = [
  {
    id: 'web-front',
    name: 'web-front',
    port: '8080',
    cpuPercent: 0.5,
    memoryMb: 410,
    isOn: true,
  },
  {
    id: 'queue-worker',
    name: 'queue-worker',
    port: '8081',
    cpuPercent: 1.4,
    memoryMb: 780,
    isOn: false,
  },
  {
    id: 'cache',
    name: 'cache',
    port: '6380',
    cpuPercent: 0.2,
    memoryMb: 240,
    isOn: true,
  },
  {
    id: 'indexer',
    name: 'indexer',
    port: '9210',
    cpuPercent: 3.1,
    memoryMb: 2400,
    isOn: false,
  },
]

/**
 * Gives the state the specimen starts in: the engine running, two services running and the table listing every service.
 *
 * Called by the specimen's reducer hook as its initial state.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialEngineState().phase // => 'running'
 * ```
 */
export function initialEngineState(): EngineState {
  return { phase: 'running', services: FIRST_SERVICES, onlyRunning: false }
}

/**
 * Tells whether a service is running now: the reader asked for it and the engine is up.
 *
 * @param state - The state.
 * @param service - The service.
 * @returns Whether it runs.
 *
 * @example
 * ```ts
 * isRunning({ ...initialEngineState(), phase: 'stopped' }, { id: 'a', name: 'a', port: '1', cpuPercent: 1, memoryMb: 1, isOn: true }) // => false
 * ```
 */
export function isRunning(state: EngineState, service: Service): boolean {
  return state.phase === 'running' && service.isOn
}

/**
 * Lists the services the table shows: all of them, or the running ones while the filter is on.
 *
 * @param state - The state.
 * @returns The services, in the table's order.
 *
 * @example
 * ```ts
 * visibleServices({ ...initialEngineState(), onlyRunning: true }).map((service) => service.id) // => ['web-front', 'cache']
 * ```
 */
export function visibleServices(state: EngineState): Service[] {
  return state.onlyRunning
    ? state.services.filter((service) => isRunning(state, service))
    : [...state.services]
}

/**
 * Writes a memory size: whole megabytes under a gigabyte, gigabytes with one decimal from there.
 *
 * @param megabytes - The size in megabytes.
 * @returns For example `640 MB` or `1.7 GB`.
 *
 * @example
 * ```ts
 * formatMemory(1750) // => '1.7 GB'
 * formatMemory(640) // => '640 MB'
 * ```
 */
export function formatMemory(megabytes: number): string {
  // Under a gigabyte the megabytes are the plainer figure
  if (megabytes < 1024) {
    return `${String(Math.round(megabytes))} MB`
  }
  return `${(megabytes / 1024).toFixed(1)} GB`
}

/**
 * Works out the figures the bar shows: the engine and each running service add to the memory and the processor, and
 * while the engine is not running those two read `--`.
 *
 * @param state - The state.
 * @returns The figures, written out.
 *
 * @example
 * ```ts
 * figuresOf(initialEngineState()).memory // => '970 MB of 4.0 GB'
 * ```
 */
export function figuresOf(state: EngineState): Figures {
  const disk = `${DISK_USED_GB.toFixed(1)} GB of ${String(DISK_LIMIT_GB)} GB`
  // A stopped or starting engine reports no use of memory and processor
  if (state.phase !== 'running') {
    return { memory: '--', cpu: '--', disk, isMemoryHigh: false }
  }
  const running = state.services.filter((service) => service.isOn)
  const memoryMb =
    ENGINE_MEMORY_MB +
    running.reduce((sum, service) => sum + service.memoryMb, 0)
  const cpuPercent =
    ENGINE_CPU_PERCENT +
    running.reduce((sum, service) => sum + service.cpuPercent, 0)
  return {
    memory: `${formatMemory(memoryMb)} of ${formatMemory(MEMORY_LIMIT_MB)}`,
    cpu: `${cpuPercent.toFixed(1)}%`,
    disk,
    isMemoryHigh: memoryMb >= MEMORY_LIMIT_MB * HIGH_MEMORY_SHARE,
  }
}

/**
 * Gives the words the bar says for the engine, which a screen reader hears as a status.
 *
 * @param phase - The engine's phase.
 * @returns The words.
 *
 * @example
 * ```ts
 * engineWords('starting') // => 'Engine starting'
 * ```
 */
export function engineWords(phase: EnginePhase): string {
  return {
    stopped: 'Engine stopped',
    starting: 'Engine starting',
    running: 'Engine running',
  }[phase]
}

/**
 * Applies what a reader or the clock did to the state. A service can be switched only while the engine runs, and the
 * engine can be started only from stopped and finish starting only from starting, so that a late timer changes nothing.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * engineReducer(initialEngineState(), { type: 'stopEngine' }).phase // => 'stopped'
 * ```
 */
export function engineReducer(
  state: EngineState,
  action: EngineAction,
): EngineState {
  // Each kind of action changes one part of the state
  switch (action.type) {
    case 'startEngine': {
      return state.phase === 'stopped' ? { ...state, phase: 'starting' } : state
    }
    case 'engineStarted': {
      return state.phase === 'starting' ? { ...state, phase: 'running' } : state
    }
    case 'stopEngine': {
      return { ...state, phase: 'stopped' }
    }
    case 'toggleService': {
      // A service cannot be switched while the engine is down
      if (state.phase !== 'running') {
        return state
      }
      return {
        ...state,
        services: state.services.map((service) =>
          service.id === action.id
            ? { ...service, isOn: !service.isOn }
            : service,
        ),
      }
    }
    case 'onlyRunning': {
      return { ...state, onlyRunning: action.value }
    }
  }
}
