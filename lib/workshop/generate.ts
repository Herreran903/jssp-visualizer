/**
 * PROBLEMS OF ANY SIZE
 *
 * The numbers of a job depend only on its place, so one more job or one more
 * machine leaves the rest as it was, and a size is always the same problem.
 */
import type { ProblemType } from '../../types/domain'

export interface Size {
  jobs: number
  machines: number
}

/** Over this the solvers find almost nothing in the time that the service has. */
export const LARGEST: Size = { jobs: 20, machines: 20 }
export const SMALLEST: Size = { jobs: 2, machines: 2 }

/** A whole number from `low` to `high` that is always the same for a place. */
function pick(low: number, high: number, row: number, column: number) {
  let h = Math.imul(row + 1, 0x9e3779b1) ^ Math.imul(column + 1, 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
  return low + ((h ^ (h >>> 15)) >>> 0) % (high - low + 1)
}
const [WEIGHT, DUE, STOP] = [101, 102, 103]

/** The sizes of the list. The visitor can also go one by one. */
export const SIZES: Size[] = [
  { jobs: 10, machines: 10 },
  { jobs: 15, machines: 15 },
  LARGEST,
]

export const generatedId = (type: ProblemType, { jobs, machines }: Size) => `size-${type}-${jobs}x${machines}`
export const generatedName = (type: ProblemType, { jobs, machines }: Size) =>
  `${type === 'jssp_maint' ? 'Mantenimiento' : 'Entregas'}, ${jobs} × ${machines}`

/** The type and the size of a generated problem, from its id. */
export function readGeneratedId(id: string): { type: ProblemType; size: Size } | null {
  const [, type, jobs, machines] = /^size-(\w+)-(\d+)x(\d+)$/.exec(id) ?? []
  return type ? { type: type as ProblemType, size: { jobs: Number(jobs), machines: Number(machines) } } : null
}

/** The nearest size that the workshop takes. */
export const allowed = ({ jobs, machines }: Size): Size => ({
  jobs: Math.max(SMALLEST.jobs, Math.min(LARGEST.jobs, jobs)),
  machines: Math.max(SMALLEST.machines, Math.min(LARGEST.machines, machines)),
})

/** The .dzn file of a problem of that size. */
export function generate(type: ProblemType, { jobs, machines }: Size): string {
  const list = <T>(length: number, of: (i: number) => T) => Array.from({ length }, (_, i) => of(i))
  const table = (sizes: string, rows: (number | boolean)[][]) =>
    `array2d(${sizes}, [\n${rows.map((r) => `  ${r.join(', ')}`).join(',\n')}\n])`
  const durations = list(jobs, (j) => list(machines, (m) => pick(1, 9, j, m)))
  const load = Math.max(...list(machines, (m) => durations.reduce((sum, d) => sum + d[m], 0)))

  if (type === 'jssp_maint') {
    // One of each three machines stops once, more or less at the middle of its work.
    const stops = list(machines, (m) => {
      const start = m * 4 + Math.round((load * pick(25, 60, m, STOP)) / 100)
      return m % 3 === 1 ? { start, end: start + pick(3, 6, m, STOP + 1) } : null
    })
    return [
      `JOBS = ${jobs};`,
      `TASKS = ${machines};`,
      `PROC_TIME = ${table('1..JOBS, 1..TASKS', durations)};`,
      'MAX_MAINT_WINDOWS = 1;',
      `MAINT_START = ${table('1..TASKS, 1..MAX_MAINT_WINDOWS', stops.map((s) => [s?.start ?? 0]))};`,
      `MAINT_END = ${table('1..TASKS, 1..MAX_MAINT_WINDOWS', stops.map((s) => [s?.end ?? 0]))};`,
      `MAINT_ACTIVE = ${table('1..TASKS, 1..MAX_MAINT_WINDOWS', stops.map((s) => [s !== null]))};`,
    ].join('\n') + '\n'
  }

  // A job has time for its own work and for a part of the queue.
  const dueDates = durations.map((d, j) => {
    const own = d.reduce((sum, n) => sum + n, 0)
    return own + Math.round((load * pick(10, 90, j, DUE)) / 100)
  })
  return [
    `jobs = ${jobs};`,
    `tasks = ${machines};`,
    `d = ${table('1..jobs, 1..tasks', durations)};`,
    `weights = [${list(jobs, (j) => pick(1, 5, j, WEIGHT)).join(', ')}];`,
    `due_dates = [${dueDates.join(', ')}];`,
  ].join('\n') + '\n'
}
