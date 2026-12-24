import { useFrame } from '@react-three/fiber'
import { useRef, type RefObject } from 'react'
import type { Group } from 'three'
import { Box, Cylinder } from './Drawn'

/**
 * THE MACHINES
 *
 * Each one leaves the work at x 0, y 1.02, z 0.35, and has a part that moves
 * while it works. `turns` is how far the work is: it does not change while the
 * machine rests.
 */
export type Turns = RefObject<number>
type Machine = (props: { turns: Turns }) => React.ReactNode

/** Moves a part of the machine with the work. */
function useMove(turns: Turns, move: (part: Group, turns: number) => void) {
  const part = useRef<Group>(null)
  useFrame(() => {
    if (part.current) move(part.current, turns.current)
  })
  return part
}

const HALF = Math.PI / 2
const wave = (turns: number) => (1 - Math.cos(turns * Math.PI * 2)) / 2

const Drill: Machine = ({ turns }) => {
  const bit = useMove(turns, (g, t) => {
    g.position.y = 1.98 - wave(t) * 0.42
    g.rotation.y = t * 40
  })
  return (
    <>
      <Box size={[1.7, 0.72, 1.6]} position={[0, 0.36, 0]} />
      <Box size={[1.2, 0.08, 1]} position={[0, 0.76, 0.25]} />
      <Box size={[0.3, 1.75, 0.3]} position={[0, 1.6, -0.55]} />
      <Box size={[0.62, 0.52, 1.35]} position={[0, 2.35, -0.12]} />
      <Cylinder radius={0.16} height={0.2} position={[0, 2.71, -0.45]} />
      <group ref={bit} position={[0, 1.98, 0.35]}>
        <Cylinder radius={0.13} height={0.34} position={[0, 0, 0]} />
        <Cylinder radius={0.05} height={0.42} position={[0, -0.36, 0]} sides={6} />
      </group>
    </>
  )
}

const Lathe: Machine = ({ turns }) => {
  const chuck = useMove(turns, (g, t) => (g.rotation.x = t * 30))
  const tool = useMove(turns, (g, t) => (g.position.x = -0.45 + wave(t) * 0.8))
  return (
    <>
      <Box size={[0.7, 0.62, 1.1]} position={[-0.95, 0.31, 0.1]} />
      <Box size={[0.7, 0.62, 1.1]} position={[0.95, 0.31, 0.1]} />
      <Box size={[2.7, 0.16, 1.1]} position={[0, 0.7, 0.1]} />
      <Box size={[0.75, 0.86, 0.95]} position={[-0.97, 1.21, 0.1]} />
      <Box size={[0.42, 0.62, 0.6]} position={[1.05, 1.09, 0.1]} />
      <group ref={chuck} position={[-0.5, 1.28, 0.32]}>
        <Cylinder radius={0.33} height={0.18} rotation={[0, 0, HALF]} />
        <Box size={[0.12, 0.2, 0.12]} position={[0.14, 0.2, 0]} />
        <Box size={[0.12, 0.2, 0.12]} position={[0.14, -0.2, 0]} />
      </group>
      <group ref={tool} position={[-0.45, 0.9, 0.86]}>
        <Box size={[0.36, 0.26, 0.4]} />
      </group>
    </>
  )
}

const Press: Machine = ({ turns }) => {
  const ram = useMove(turns, (g, t) => (g.position.y = 2.12 - Math.pow(wave(t * 1.4), 3) * 0.44))
  return (
    <>
      <Box size={[2, 0.78, 1.5]} position={[0, 0.39, 0]} />
      {[-0.82, 0.82].map((x) => (
        <Box key={x} size={[0.26, 1.7, 0.7]} position={[x, 1.63, -0.12]} />
      ))}
      <Box size={[2, 0.5, 0.95]} position={[0, 2.7, -0.12]} />
      <group ref={ram} position={[0, 2.12, 0.2]}>
        <Box size={[1.12, 0.3, 0.75]} />
        <Cylinder radius={0.12} height={0.5} position={[0, 0.36, -0.2]} />
      </group>
    </>
  )
}

const Mill: Machine = ({ turns }) => {
  const bridge = useMove(turns, (g, t) => (g.position.x = -0.55 + wave(t * 0.8) * 1.1))
  return (
    <>
      <Box size={[2.6, 0.7, 1.7]} position={[0, 0.35, 0]} />
      <Box size={[2.2, 0.08, 1.05]} position={[0, 0.74, 0.12]} />
      <group ref={bridge} position={[-0.55, 0, 0]}>
        <Box size={[0.24, 1.15, 0.16]} position={[0, 1.27, -0.72]} />
        <Box size={[0.24, 1.15, 0.16]} position={[0, 1.27, 0.78]} />
        <Box size={[0.34, 0.3, 1.66]} position={[0, 1.98, 0.03]} />
        <Box size={[0.32, 0.56, 0.32]} position={[0.2, 1.85, 0.35]} />
        <Cylinder radius={0.06} height={0.2} position={[0.2, 1.47, 0.35]} sides={6} />
      </group>
    </>
  )
}

const Saw: Machine = ({ turns }) => {
  const arm = useMove(turns, (g, t) => (g.rotation.x = -0.42 + wave(t) * 0.4))
  const blade = useMove(turns, (g, t) => (g.rotation.x = t * 34))
  return (
    <>
      <Box size={[2.3, 0.1, 1.5]} position={[0, 0.76, 0]} />
      {[-0.95, 0.95].flatMap((x) =>
        [-0.55, 0.55].map((z) => <Box key={`${x} ${z}`} size={[0.16, 0.72, 0.16]} position={[x, 0.36, z]} />)
      )}
      <Box size={[0.5, 0.6, 0.34]} position={[0.42, 1.1, -0.55]} />
      <group ref={arm} position={[0.42, 1.42, -0.55]} rotation={[-0.42, 0, 0]}>
        <Box size={[0.2, 0.2, 1]} position={[0, 0.1, 0.45]} />
        <group ref={blade} position={[-0.16, 0.06, 0.92]}>
          <Cylinder radius={0.46} height={0.05} rotation={[0, 0, HALF]} sides={14} />
          <Cylinder radius={0.1} height={0.14} rotation={[0, 0, HALF]} />
        </group>
      </group>
    </>
  )
}

const MACHINES = [Saw, Lathe, Drill, Mill, Press]

/** The machine of a place. After the last kind they start again. */
export function MachineAt({ index, turns }: { index: number; turns: Turns }) {
  const Kind = MACHINES[index % MACHINES.length]
  return <Kind turns={turns} />
}
