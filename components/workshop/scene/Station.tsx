import { Html } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group } from 'three'
import type { Clock } from '../../../lib/workshop/clock'
import { QUEUE, SURFACE, type Layout } from '../../../lib/workshop/layout'
import type { MaintenanceWindow, Operation } from '../../../types/solution'
import styles from '../workshop.module.css'
import { Box, Cylinder } from './Drawn'
import { MachineAt } from './machines'

/** Seconds of machine for each unit of the schedule. */
const TURNS = 0.9

/** A machine with its table. It moves only while it has work. */
export function Station({ index, place, work, stops, clock }: {
  index: number
  place: Layout['machines'][number]
  work: Operation[]
  stops: MaintenanceWindow[]
  clock: Clock
}) {
  const turns = useRef(0)
  const sign = useRef<Group>(null)
  const invalidate = useThree((s) => s.invalidate)
  useFrame((_, seconds) => {
    const now = clock.time
    const busy = work.find((o) => o.start <= now && now < o.end)
    // It rests in its first position, so the arm is not on the way of the next part.
    turns.current = busy ? (now - busy.start) * TURNS : 0
    if (!sign.current) return
    const goal = stops.some((s) => s.start <= now && now < s.end) ? 1 : 0.001
    const rest = goal - sign.current.scale.y
    if (Math.abs(rest) < 0.004) return
    sign.current.scale.setScalar(sign.current.scale.y + rest * Math.min(1, seconds * 10))
    invalidate()
  })
  const { x, z, way } = place
  return (
    <group position={[x, 0, z]}>
      <MachineAt index={index} turns={turns} />
      <Table position={[-way * QUEUE, 0, 0.35]} size={[0.84, SURFACE.table, 2.5]} />
      <Html center position={[0, 0, 1.55]} zIndexRange={[4, 0]} className={styles.machine}>
        M{index + 1}
      </Html>
      {stops.length > 0 && (
        <group ref={sign} position={[0, 0, 1.05]} scale={0.001}>
          {[-0.85, 0.85].map((side) => (
            <Cylinder key={side} radius={0.24} top={0.04} height={0.7} position={[side, 0.35, 0]} face="#ffb35c" />
          ))}
          <Box size={[1.7, 0.16, 0.06]} position={[0, 0.5, 0]} face="#ffb35c" />
        </group>
      )}
    </group>
  )
}

/** A top with four legs. */
export function Table({ size: [w, h, d], position }: { size: [number, number, number]; position: [number, number, number] }) {
  return (
    <group position={position}>
      <Box size={[w, 0.08, d]} position={[0, h - 0.04, 0]} />
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <Box
            key={`${sx} ${sz}`}
            size={[0.07, h - 0.08, 0.07]}
            position={[sx * (w / 2 - 0.06), (h - 0.08) / 2, sz * (d / 2 - 0.06)]}
            line={1}
          />
        ))
      )}
    </group>
  )
}
