'use client'
import { useEffect, useMemo, useRef } from 'react'
import { indexOf } from '../../lib/workshop/problem'
import { endsOf, measure, type Metrics } from '../../lib/workshop/schedule'
import { pencil } from './palette'
import { SOLVERS, VARIABLES } from './TitleBlock'
import type { WorkshopState } from './useWorkshop'
import styles from './workshop.module.css'

const percent = (part: number) => `${Math.round(part * 100)}%`

/** What each number is, with its explanation. A row without numbers is not shown. */
const ROWS: [name: string, help: string, of: (m: Metrics) => number | string | undefined][] = [
  ['Fin', 'Cuando termina la última tarea', (m) => m.makespan],
  ['Tardanza ponderada', 'El retraso de cada trabajo multiplicado por su peso, todo sumado', (m) => m.weighted],
  ['Tardanza total', 'El retraso de todos los trabajos, sin pesos', (m) => m.tardiness],
  ['Mayor tardanza', 'El retraso del trabajo que más se pasa de su entrega', (m) => m.worst],
  ['Trabajos tarde', 'Los que terminan después de su entrega', (m) => m.late],
  ['Uso', 'Parte del tiempo en que las máquinas trabajan', (m) => percent(m.busy)],
]

/** The table that goes over the title block of a blueprint, with every number of the schedules. */
export function Statistics({ workshop }: { workshop: WorkshopState }) {
  const { sheet, solution } = workshop
  const { problem } = sheet
  const [solver, visitor] = useMemo(
    () => [sheet.solver, sheet.visitor].map((s) => (s ? measure(problem, s) : null)),
    [sheet.solver, sheet.visitor, problem]
  )
  const shown = (sheet.author === 'solver' ? solver : visitor) as Metrics
  const stopped = problem.maintenance.reduce((sum, w) => sum + w.duration, 0)

  return (
    <div className={styles.stats}>
      <table>
        <thead>
          <tr>
            <th scope="col">Estadísticas</th>
            <th scope="col" data-shown={sheet.author === 'solver' || undefined}>Solver</th>
            <th scope="col" data-shown={sheet.author === 'visitor' || undefined}>Tu orden</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.filter(([, , of]) => of(shown) !== undefined).map(([name, help, of]) => (
            <tr key={name} title={help}>
              <th scope="row">{name}</th>
              <td data-shown={sheet.author === 'solver' || undefined}>{solver ? of(solver) : ''}</td>
              <td data-shown={sheet.author === 'visitor' || undefined}>{visitor ? of(visitor) : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <MachineUse workshop={workshop} use={shown.use} />
      <Jobs workshop={workshop} />
      <p>
        {solution.operations.length} tareas en {solution.machines.length} máquinas.
        {problem.maintenance.length > 0 &&
          ` ${problem.maintenance.length === 1 ? 'Una parada' : `${problem.maintenance.length} paradas`} de mantenimiento, ${stopped} de tiempo.`}
      </p>
      {sheet.runs.length > 0 && (
        <ol className={styles.runs} aria-label="Últimas soluciones">
          {sheet.runs.slice(-4).map((run, i) => (
            <li key={i}>
              <span>{SOLVERS[run.config.solver]}, {VARIABLES[run.config.searchHeuristic].toLowerCase()}</span>
              <b title={run.proven ? 'Es el mejor posible' : 'Es lo mejor que encontró en su tiempo'}>
                {run.cost}{run.proven ? '' : '*'}
              </b>
              <span>{run.elapsedMs === undefined ? '' : `${(run.elapsedMs / 1000).toFixed(2)} s`}</span>
            </li>
          ))}
          {sheet.runs.slice(-4).some((run) => !run.proven) && <li>* Se le acabó el tiempo antes de probar que es el mejor.</li>}
        </ol>
      )}
    </div>
  )
}

/** The use of each machine. The bar fills while the workshop works. */
function MachineUse({ workshop: { clock, solution }, use }: { workshop: WorkshopState; use: number[] }) {
  const done = useRef<(HTMLElement | null)[]>([])
  useEffect(() => {
    const show = () => {
      const work = use.map(() => 0)
      for (const o of solution.operations)
        work[indexOf(o.machineId)] += Math.max(0, Math.min(o.duration, clock.time - o.start))
      work.forEach((time, m) => {
        const bar = done.current[m]
        if (bar) bar.style.width = percent(time / solution.makespan)
      })
    }
    show()
    return clock.subscribe(show)
  }, [clock, solution, use])
  return (
    <ul className={styles.use} aria-label="Uso de cada máquina">
      {use.map((part, m) => (
        <li key={m}>
          <span>M{m + 1}</span>
          <i>
            <i style={{ width: percent(part) }} />
            <i ref={(bar) => void (done.current[m] = bar)} />
          </i>
          <span>{percent(part)}</span>
        </li>
      ))}
    </ul>
  )
}

/** Each job: when it ends and how late, or how long it waits. */
function Jobs({ workshop: { sheet: { problem }, solution } }: { workshop: WorkshopState }) {
  const { durations, dueDates, weights } = problem
  const ends = endsOf(solution, durations.length)
  const starts = durations.map((_, job) =>
    Math.min(...solution.operations.filter((o) => indexOf(o.jobId) === job).map((o) => o.start))
  )
  const names = dueDates ? ['Peso', 'Entrega', 'Fin', 'Tarde'] : ['Inicio', 'Fin', 'Espera']
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">Trabajo</th>
          {names.map((n) => <th key={n} scope="col">{n}</th>)}
        </tr>
      </thead>
      <tbody>
        {durations.map((d, job) => {
          const late = dueDates ? Math.max(0, ends[job] - dueDates[job]) : 0
          const wait = ends[job] - starts[job] - d.reduce((sum, n) => sum + n, 0)
          const values = dueDates ? [weights?.[job], dueDates[job], ends[job], late] : [starts[job], ends[job], wait]
          return (
            <tr key={job} data-late={late > 0 || undefined}>
              <th scope="row"><b style={{ background: pencil(job) }}>{job + 1}</b></th>
              {values.map((v, i) => <td key={names[i]}>{v}</td>)}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
