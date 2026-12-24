import type { ProblemType } from '../../types/domain'
import type { MaintenanceWindow } from '../../types/solution'

/**
 * A job shop instance as numbers, read from its .dzn file. In both models the
 * task j of every job goes through the machine j.
 */
export interface Problem {
  type: ProblemType
  /** durations[job][machine] */
  durations: number[][]
  /** Only with due dates, one per job. */
  weights?: number[]
  dueDates?: number[]
  maintenance: MaintenanceWindow[]
}

export const jobId = (job: number) => `J${job + 1}`
export const machineId = (machine: number) => `M${machine + 1}`
export const indexOf = (id: string) => Number(id.slice(1)) - 1

export const withoutComments = (dzn: string) => dzn.replace(/%.*$/gm, '')

/** The two models use different names, so the file says what it is. */
export const typeOf = (dzn: string): ProblemType =>
  /\bPROC_TIME\s*=/.test(withoutComments(dzn)) ? 'jssp_maint' : 'tardanza_ponderada'

/** Reads a valid file. It returns null if something does not fit. */
export function readProblem(dzn: string): Problem | null {
  const text = withoutComments(dzn)
  const type = typeOf(dzn)
  const list = (name: string) => {
    const found = new RegExp(`\\b${name}\\s*=[^;\\[]*\\[([^\\]]*)\\]`).exec(text)
    return found ? found[1].split(',').map((x) => x.trim()).filter(Boolean) : []
  }
  const size = (name: string) => Number(new RegExp(`\\b${name}\\s*=\\s*(\\d+)`).exec(text)?.[1] ?? 0)

  const [jobs, machines, times] =
    type === 'jssp_maint'
      ? [size('JOBS'), size('TASKS'), list('PROC_TIME')]
      : [size('jobs'), size('tasks'), list('d')]
  const numbers = times.map(Number)
  if (!jobs || !machines || numbers.length !== jobs * machines) return null
  if (numbers.some((n) => !(n >= 0))) return null
  const durations = Array.from({ length: jobs }, (_, j) => numbers.slice(j * machines, (j + 1) * machines))

  if (type === 'jssp_maint') return { type, durations, maintenance: readMaintenance(size, list, machines) }

  const weights = list('weights').map(Number)
  const dueDates = list('due_dates').map(Number)
  if (weights.length !== jobs || dueDates.length !== jobs) return null
  return { type, durations, weights, dueDates, maintenance: [] }
}

function readMaintenance(
  size: (name: string) => number,
  list: (name: string) => string[],
  machines: number
): MaintenanceWindow[] {
  const perMachine = size('MAX_MAINT_WINDOWS')
  const [starts, ends, active] = ['MAINT_START', 'MAINT_END', 'MAINT_ACTIVE'].map(list)
  return Array.from({ length: machines * perMachine }, (_, i) => i)
    .filter((i) => active[i] === 'true' && Number(ends[i]) > Number(starts[i]))
    .map((i) => {
      const [start, end] = [Number(starts[i]), Number(ends[i])]
      return { machineId: machineId(Math.floor(i / perMachine)), start, end, duration: end - start }
    })
}
