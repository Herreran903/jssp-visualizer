import type { Operation, Solution } from '../../types/solution'
import type { Problem } from './problem'

/**
 * The schedule when every machine takes the jobs in the same order, each task
 * as soon as it can. A task never crosses a maintenance window.
 */
export function scheduleInOrder(problem: Problem, order: number[]): Solution {
  const free = problem.durations[0].map(() => 0)
  const starts = problem.durations.map((d) => d.map(() => 0))
  for (const job of order) {
    let ready = 0
    problem.durations[job].forEach((duration, machine) => {
      const start = firstGap(problem, machine, Math.max(ready, free[machine]), duration)
      starts[job][machine] = start
      ready = free[machine] = start + duration
    })
  }
  return solutionFrom(problem, starts)
}

function firstGap(problem: Problem, machine: number, from: number, duration: number) {
  return problem.maintenance
    .filter((w) => w.machineId === `M${machine + 1}`)
    .sort((a, b) => a.start - b.start)
    .reduce((start, w) => (start < w.end && start + duration > w.start ? w.end : start), from)
}

/** Start times, starts[job][machine], in the shape that the service returns. */
export function solutionFrom(problem: Problem, starts: number[][]): Solution {
  const operations = problem.durations.flatMap((durations, job) =>
    durations.map((duration, machine) => ({
      jobId: `J${job + 1}`,
      machineId: `M${machine + 1}`,
      opId: `J${job + 1}-${machine + 1}`,
      start: starts[job][machine],
      end: starts[job][machine] + duration,
      duration,
      dueDate: problem.dueDates?.[job],
    }))
  )
  return {
    makespan: Math.max(...operations.map((o) => o.end)),
    machines: problem.durations[0].map((_, m) => ({ id: `M${m + 1}`, name: `M${m + 1}` })),
    operations,
    maintenanceWindows: problem.maintenance,
    stats: {},
  }
}

export interface Metrics {
  makespan: number
  /** Only with due dates. */
  weighted?: number
  tardiness?: number
  late?: number
  worst?: number
  /** Part of the time that the machines work, from 0 to 1. */
  busy: number
  /** The same for each machine. */
  use: number[]
}

/** The end of each job. */
export function endsOf(solution: Solution, jobs: number): number[] {
  return Array.from({ length: jobs }, (_, job) =>
    Math.max(0, ...solution.operations.filter((o) => o.jobId === `J${job + 1}`).map((o) => o.end))
  )
}

export function measure(problem: Problem, solution: Solution): Metrics {
  const work = solution.machines.map(() => 0)
  for (const o of solution.operations) work[Number(o.machineId.slice(1)) - 1] += o.duration
  const use = work.map((time) => time / (solution.makespan || 1))
  const metrics: Metrics = {
    makespan: solution.makespan,
    busy: use.reduce((sum, u) => sum + u, 0) / (use.length || 1),
    use,
  }
  const { dueDates, weights } = problem
  if (!dueDates || !weights) return metrics
  const tardiness = endsOf(solution, dueDates.length).map((end, job) => Math.max(0, end - dueDates[job]))
  return {
    ...metrics,
    weighted: tardiness.reduce((sum, t, job) => sum + t * weights[job], 0),
    tardiness: tardiness.reduce((sum, t) => sum + t, 0),
    late: tardiness.filter((t) => t > 0).length,
    worst: Math.max(...tardiness),
  }
}

/** What the model makes small: the weighted tardiness or the end of the work. */
export const costOf = (m: Metrics) => m.weighted ?? m.makespan

/** The jobs in the order that they start. */
export function orderOf(solution: Solution): number[] {
  const first = new Map<string, number>()
  for (const { jobId, start } of solution.operations)
    first.set(jobId, Math.min(start, first.get(jobId) ?? Infinity))
  return [...first].sort((a, b) => a[1] - b[1]).map(([id]) => Number(id.slice(1)) - 1)
}

/** Where a job is: in the entry, waiting for a machine, in it, or finished. */
export type Stop = { at: 'entry' | 'exit' } | { at: 'queue' | 'machine'; machine: number }

/** The stop of a job at a time. `operations` are the ones of that job. */
export function stopOf(operations: Operation[], time: number): Stop {
  const sorted = [...operations].sort((a, b) => a.start - b.start || a.end - b.end)
  const next = sorted.findIndex((o) => time < o.end)
  if (next < 0) return { at: 'exit' }
  const machine = Number(sorted[next].machineId.slice(1)) - 1
  if (time >= sorted[next].start) return { at: 'machine', machine }
  return next === 0 ? { at: 'entry' } : { at: 'queue', machine }
}
