import { Line } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group } from 'three'
import { pathOf, type Layout, type Point } from '../../../lib/workshop/layout'
import { FLOOR, INK } from '../palette'
import { Box } from './Drawn'

export const WALL = 2.5
const THICK = 0.18
const DOOR = 1.9

/** The floor, its walls and the way of the work. `open` moves the door. */
export function Building({ layout, open }: { layout: Layout; open: boolean }) {
  const { width, depth, door } = layout
  const [left, back] = [-width / 2, -depth / 2]
  const doorTop = door - DOOR / 2
  const doorBottom = door + DOOR / 2
  const windows = Math.max(2, Math.round(width / 5))
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[width, depth]} />
        <meshBasicMaterial color={FLOOR} />
      </mesh>
      <Tiles width={width} depth={depth} />
      <Way layout={layout} />

      {/* The two walls behind are whole. The ones in front are cut, to see inside. */}
      <Box size={[width + THICK * 2, WALL, THICK]} position={[0, WALL / 2, back - THICK / 2]} />
      <Box size={[THICK, WALL, doorTop - back]} position={[left - THICK / 2, WALL / 2, (back + doorTop) / 2]} />
      <Box size={[THICK, WALL, -back - doorBottom]} position={[left - THICK / 2, WALL / 2, (doorBottom - back) / 2]} />
      <Box size={[width + THICK * 2, 0.14, THICK]} position={[0, 0.07, -back + THICK / 2]} />
      <Box size={[THICK, 0.14, depth]} position={[-left + THICK / 2, 0.07, 0]} />
      {Array.from({ length: windows }, (_, i) => (
        <Window key={i} x={left + ((i + 0.5) * width) / windows} z={back + 0.01} />
      ))}
      <Door x={left} z={doorTop} open={open} />
    </>
  )
}

/** The squares of the floor. */
function Tiles({ width, depth }: { width: number; depth: number }) {
  const points: Point[] = []
  for (let x = Math.ceil(-width / 2); x < width / 2; x++) points.push([x, 0, -depth / 2], [x, 0, depth / 2])
  for (let z = Math.ceil(-depth / 2); z < depth / 2; z++) points.push([-width / 2, 0, z], [width / 2, 0, z])
  return <Line segments points={points} color={INK} lineWidth={0.6} transparent opacity={0.16} />
}

/** The dashed line that the parts follow, with an arrow before each machine. */
function Way({ layout }: { layout: Layout }) {
  const points = pathOf(layout)
  return (
    <group position={[0, 0.02, 0]}>
      <Line points={points} color={INK} lineWidth={1.4} dashed dashSize={0.28} gapSize={0.2} />
      {points.slice(1).map((to, i) => {
        const from = points[i]
        const angle = Math.atan2(to[2] - from[2], to[0] - from[0])
        const middle: Point = [(from[0] + to[0]) / 2, 0, (from[2] + to[2]) / 2]
        return (
          <group key={i} position={middle} rotation={[0, -angle, 0]}>
            <Line points={[[-0.2, 0, -0.17], [0.12, 0, 0], [-0.2, 0, 0.17]]} color={INK} lineWidth={1.6} />
          </group>
        )
      })}
    </group>
  )
}

function Window({ x, z }: { x: number; z: number }) {
  const [w, low, high] = [1.1, 1.15, 2.05]
  const frame: Point[] = [[-w, low, 0], [w, low, 0], [w, high, 0], [-w, high, 0], [-w, low, 0]]
  return (
    <group position={[x, 0, z]}>
      <Line points={frame} color={INK} lineWidth={1} />
      <Line points={[[0, low, 0], [0, high, 0]]} color={INK} lineWidth={1} />
    </group>
  )
}

/** The door, with the arc that a plan draws for it. */
function Door({ x, z, open }: { x: number; z: number; open: boolean }) {
  const leaf = useRef<Group>(null)
  const invalidate = useThree((s) => s.invalidate)
  useFrame((_, seconds) => {
    if (!leaf.current) return
    const rest = (open ? 1.45 : 0) - leaf.current.rotation.y
    if (Math.abs(rest) < 0.002) return
    leaf.current.rotation.y += rest * Math.min(1, seconds * 4)
    invalidate()
  })
  const arc = Array.from({ length: 17 }, (_, i): Point => {
    const a = (i / 16) * (Math.PI / 2)
    return [Math.sin(a) * DOOR, 0.02, Math.cos(a) * DOOR]
  })
  return (
    <group position={[x, 0, z]}>
      <Line points={arc} color={INK} lineWidth={1} transparent opacity={0.7} />
      <group ref={leaf}>
        <Box size={[0.08, WALL * 0.82, DOOR]} position={[0, WALL * 0.41, DOOR / 2]} />
      </group>
    </group>
  )
}
