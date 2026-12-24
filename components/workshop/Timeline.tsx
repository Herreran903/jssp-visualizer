'use client'
import { useEffect, useRef, type CSSProperties } from 'react'
import type { Clock } from '../../lib/workshop/clock'
import { indexOf, type Problem } from '../../lib/workshop/problem'
import { endsOf } from '../../lib/workshop/schedule'
import type { Solution } from '../../types/solution'
import { pencil } from './palette'
import styles from './workshop.module.css'

/** A round step that leaves about eight marks. */
function stepFor(extent: number) {
  const raw = extent / 8
  const power = 10 ** Math.floor(Math.log10(raw))
  return Math.max(1, [1, 2, 5, 10].map((n) => n * power).find((n) => n >= raw) ?? raw)
}

/** The schedule as a dimensioned drawing. It is also the bar to go to any time. */
export function Timeline({ problem, solution, extent, clock }: {
  problem: Problem
  solution: Solution
  /** Last time of the axis. It is the same for the two schedules, to compare them. */
  extent: number
  clock: Clock
}) {
  const range = useRef<HTMLInputElement>(null)
  const head = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const show = () => {
      if (head.current) head.current.style.left = `${(clock.time / extent) * 100}%`
      if (range.current) range.current.value = String(clock.time)
    }
    show()
    return clock.subscribe(show)
  }, [clock, extent])

  const at = (time: number) => `${(time / extent) * 100}%`
  const step = stepFor(extent)
  const ticks = Array.from({ length: Math.floor(extent / step) + 1 }, (_, i) => i * step)
  const ends = endsOf(solution, problem.durations.length)

  return (
    <div
      className={styles.timeline}
      style={{ '--rows': solution.machines.length + (problem.dueDates ? 1 : 0) } as CSSProperties}
      data-dense={solution.machines.length > 9 || undefined}
    >
      <div className={styles.names} aria-hidden>
        {problem.dueDates && <span />}
        {solution.machines.map((m) => <span key={m.id}>{m.id}</span>)}
      </div>
      <div className={styles.chart}>
        {ticks.map((t) => <i key={t} className={styles.tick} style={{ left: at(t) }}>{t < extent * 0.965 && <b>{t}</b>}</i>)}
        {problem.dueDates && (
          <div className={styles.row}>
            {problem.dueDates.map((due, job) => (
              <span
                key={job}
                className={styles.due}
                data-late={ends[job] > due || undefined}
                style={{ left: at(due), color: pencil(job) }}
                title={`El trabajo ${job + 1} se entrega en ${due} y termina en ${ends[job]}`}
              >
                <b>{job + 1}</b>
              </span>
            ))}
          </div>
        )}
        {solution.machines.map((m) => (
          <div key={m.id} className={styles.row}>
            {solution.maintenanceWindows?.filter((w) => w.machineId === m.id).map((w) => (
              <span key={w.start} className={styles.stop} style={{ left: at(w.start), width: at(w.duration) }} />
            ))}
            {solution.operations.filter((o) => o.machineId === m.id && o.duration > 0).map((o) => {
              const job = indexOf(o.jobId)
              const due = problem.dueDates?.[job] ?? Infinity
              const late = Math.max(0, Math.min(o.duration, o.end - due))
              return (
                <span
                  key={o.opId}
                  className={styles.task}
                  style={{ left: at(o.start), width: at(o.duration), background: pencil(job) }}
                >
                  {late > 0 && <i className={styles.late} style={{ width: `${(late / o.duration) * 100}%` }} />}
                  <b>{job + 1}</b>
                </span>
              )
            })}
          </div>
        ))}
        <div className={styles.length} style={{ width: at(solution.makespan) }}>
          <b>{solution.makespan}</b>
        </div>
        <div ref={head} className={styles.head} />
        <input
          ref={range}
          type="range"
          min={0}
          max={extent}
          step="any"
          defaultValue={0}
          aria-label="Momento del horario"
          onChange={(e) => clock.seek(Number(e.target.value))}
        />
      </div>
    </div>
  )
}
