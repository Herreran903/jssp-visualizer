import { Html } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group } from 'three'
import type { Clock } from '../../../lib/workshop/clock'
import { PART, placeOf, type Layout } from '../../../lib/workshop/layout'
import { stopOf, type Stop } from '../../../lib/workshop/schedule'
import type { Operation, Solution } from '../../../types/solution'
import { PAPER, pencil } from '../palette'
import styles from '../workshop.module.css'
import { Box } from './Drawn'

/** How fast a part goes to its next stop. */
const SPEED = 6

const sameStop = (a: Stop, b: Stop) =>
  a.at === b.at && ('machine' in a ? a.machine : -1) === ('machine' in b ? b.machine : -1)

/** Where each job is at a time, with its place in the queue of that stop. */
function placesAt(layout: Layout, jobs: Operation[][], time: number) {
  const stops = jobs.map((operations) => stopOf(operations, time))
  return stops.map((stop, job) => {
    const slot = stops.filter((other, i) => i !== job && sameStop(stop, other) && goesFirst(jobs, stop, i, job, time)).length
    return placeOf(layout, stop, slot)
  })
}

/** In a queue the next one to start goes first, and on the pallet the first that ended. */
function goesFirst(jobs: Operation[][], stop: Stop, a: number, b: number, time: number) {
  const key = (job: number) =>
    stop.at === 'exit'
      ? Math.max(...jobs[job].map((o) => o.end))
      : Math.min(...jobs[job].filter((o) => o.end > time).map((o) => o.start))
  return key(a) < key(b) || (key(a) === key(b) && a < b)
}

export function Parts({ layout, solution, jobs, clock, calm }: {
  layout: Layout
  solution: Solution
  jobs: number
  clock: Clock
  /** The visitor wants no movement: the parts change place at once. */
  calm: boolean
}) {
  const parts = useRef<(Group | null)[]>([])
  const invalidate = useThree((s) => s.invalidate)
  const byJob = useMemo(
    () => Array.from({ length: jobs }, (_, j) => solution.operations.filter((o) => o.jobId === `J${j + 1}`)),
    [solution, jobs]
  )
  useFrame((_, seconds) => {
    const step = calm ? 1 : 1 - Math.exp(-SPEED * Math.min(seconds, 0.1))
    let moving = false
    placesAt(layout, byJob, clock.time).forEach(([x, y, z], job) => {
      const part = parts.current[job]
      if (!part) return
      const [dx, dz] = [x - part.position.x, z - part.position.z]
      const far = Math.hypot(dx, dz)
      // It goes up over the tables, and comes down on its place.
      const lift = calm ? 0 : Math.min(1.5, far * 0.75)
      const dy = y + lift - part.position.y
      if (far + Math.abs(dy) < 0.004) return
      part.position.x += dx * step
      part.position.z += dz * step
      part.position.y += dy * Math.min(1, step * 1.6)
      moving = true
    })
    if (moving) invalidate()
  })
  const start = useMemo(() => placesAt(layout, byJob, 0), [layout, byJob])
  return start.map((place, job) => (
    <group key={job} ref={(g) => void (parts.current[job] = g)} position={place}>
      <Box size={[PART, PART, PART]} face={pencil(job)} ink={PAPER} line={1.6} />
      <Html center position={[0, PART * 0.95, 0]} zIndexRange={[9, 5]} className={styles.part}>
        <span style={{ background: pencil(job) }}>{job + 1}</span>
      </Html>
    </group>
  ))
}
