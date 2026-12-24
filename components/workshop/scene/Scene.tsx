'use client'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { Group, OrthographicCamera } from 'three'
import { between, frameBox, PLAN, WORKSHOP, WORKSHOP_TALL, type Frame, type View } from '../../../lib/workshop/camera'
import type { Clock } from '../../../lib/workshop/clock'
import { layoutFor, SURFACE, type Layout } from '../../../lib/workshop/layout'
import type { Solution } from '../../../types/solution'
import { Building, WALL } from './Building'
import { Box } from './Drawn'
import { Parts } from './Parts'
import { Station, Table } from './Station'

/** Seconds from the plan to the workshop. */
const RISE = 1.7
/** The plan is the workshop itself, almost flat. */
const FLAT = 0.012
/** How far a drag can turn the workshop, radians. */
const TURN = { turn: 0.55, tilt: 0.32 }

const smooth = (t: number) => t * t * (3 - 2 * t)

export interface SceneProps {
  solution: Solution
  jobs: number
  clock: Clock
  /** The visitor went in: the plan rises. */
  inside: boolean
  calm: boolean
  /** The part of the screen that the panels leave free. */
  free: Frame
  /** The screen is higher than wide. */
  tall: boolean
}

/** The workshop on its blueprint. The paper is the page behind, so it has no background. */
export default function Scene(props: SceneProps) {
  return (
    <Canvas flat orthographic frameloop="demand" dpr={[1, 2]} camera={{ near: 1, far: 200 }} gl={{ alpha: true, antialias: true }}>
      <ambientLight intensity={2.1} />
      <directionalLight position={[3, 9, 6]} intensity={1.5} />
      <Workshop {...props} />
    </Canvas>
  )
}

function Workshop({ solution, jobs, clock, inside, calm, free, tall }: SceneProps) {
  const machines = solution.machines.length
  const layout = useMemo(() => layoutFor(machines, tall), [machines, tall])
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => clock.subscribe(() => invalidate()), [clock, invalidate])
  const building = useCamera(layout, tall ? WORKSHOP_TALL : WORKSHOP, inside, calm, free)
  return (
    <group ref={building}>
      <Building layout={layout} open={inside} />
      <Table
        position={[layout.entry.x + 0.39, 0, layout.entry.z]}
        size={[1.66, SURFACE.table, 3.3]}
      />
      <Box
        size={[3.3, SURFACE.pallet, 1.66]}
        position={[layout.exit.x, SURFACE.pallet / 2, layout.exit.z + 0.39]}
      />
      {layout.machines.map((place, m) => (
        <Station
          key={m}
          index={m}
          place={place}
          clock={clock}
          work={solution.operations.filter((o) => o.machineId === `M${m + 1}`)}
          stops={solution.maintenanceWindows?.filter((w) => w.machineId === `M${m + 1}`) ?? []}
        />
      ))}
      <Parts key={`${machines} ${jobs} ${tall}`} layout={layout} solution={solution} jobs={jobs} clock={clock} calm={calm} />
    </group>
  )
}

/**
 * Goes from the plan to the workshop, keeps it in the free part, and turns it with a drag.
 * It returns the ref for the group that grows.
 */
function useCamera(
  layout: Layout,
  workshop: View,
  inside: boolean,
  calm: boolean,
  free: Frame
) {
  const building = useRef<Group>(null)
  const { gl, invalidate } = useThree()
  const risen = useRef(inside ? 1 : 0)
  const drag = useRef({ turn: 0, tilt: 0 })
  const shown = useRef(free)

  useEffect(() => invalidate(), [layout, inside, free, invalidate])

  useEffect(() => {
    const canvas = gl.domElement
    let last: PointerEvent | null = null
    const down = (e: PointerEvent) => {
      last = e
      canvas.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (!last) return
      const limit = (value: number, most: number) => Math.max(-most, Math.min(most, value))
      drag.current.turn = limit(drag.current.turn - (e.clientX - last.clientX) * 0.005, TURN.turn)
      drag.current.tilt = limit(drag.current.tilt - (e.clientY - last.clientY) * 0.004, TURN.tilt)
      last = e
      invalidate()
    }
    const up = () => (last = null)
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    return () => {
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
    }
  }, [gl, invalidate])

  useFrame(({ camera, size }, seconds) => {
    const goal = inside ? 1 : 0
    if (risen.current !== goal) {
      const step = calm ? 1 : Math.min(seconds, 0.05) / RISE
      risen.current = goal > risen.current ? Math.min(1, risen.current + step) : Math.max(0, risen.current - step)
      invalidate()
    }
    // The free part changes at once when the panels come, and the workshop follows it.
    const follow = calm ? 1 : 1 - Math.exp(-7 * Math.min(seconds, 0.1))
    const sides = (['left', 'right', 'top', 'bottom'] as const).map((side) => {
      const rest = free[side] - shown.current[side]
      return [side, Math.abs(rest) < 0.5 ? free[side] : shown.current[side] + rest * follow] as const
    })
    shown.current = Object.fromEntries(sides) as unknown as Frame
    if (sides.some(([side, value]) => value !== free[side])) invalidate()

    const part = smooth(risen.current)
    // First the camera leaves the top, then the walls and the machines grow.
    const height = FLAT + (1 - FLAT) * smooth(Math.max(0, risen.current * 1.35 - 0.35))
    if (building.current) building.current.scale.y = height

    const view = between(PLAN, workshop, part)
    view.turn += drag.current.turn * part
    view.tilt += drag.current.tilt * part
    const box = { width: layout.width + 0.6, height: (WALL + 0.9) * height, depth: layout.depth + 0.6 }
    const { position, up, zoom, back } = frameBox(box, view, size, shown.current)
    const ortho = camera as OrthographicCamera
    ortho.position.set(...position)
    ortho.up.set(...up)
    ortho.lookAt(position[0] - back[0], position[1] - back[1], position[2] - back[2])
    ortho.zoom = zoom
    ortho.updateProjectionMatrix()
  })
  return building
}
