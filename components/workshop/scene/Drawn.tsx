import { Edges } from '@react-three/drei'
import type { ThreeElements } from '@react-three/fiber'
import { FACE, INK } from '../palette'

/** Sides of a drawn cylinder. Enough to look round, and its edges stay clean. */
const SIDES = 28

type Shape = Omit<ThreeElements['mesh'], 'args'> & { face?: string; ink?: string; line?: number }

function Drawn({ face = FACE, ink = INK, line = 1.3, children, ...mesh }: Shape) {
  return (
    <mesh {...mesh}>
      {children}
      <meshLambertMaterial color={face} polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} />
      <Edges threshold={24} color={ink} lineWidth={line} />
    </mesh>
  )
}

/** A box of blueprint: a flat face and white edges. */
export function Box({ size, ...shape }: Shape & { size: [number, number, number] }) {
  return (
    <Drawn {...shape}>
      <boxGeometry args={size} />
    </Drawn>
  )
}

/** A cylinder, standing unless `rotation` says something else. */
export function Cylinder({ radius, top = radius, height, sides = SIDES, ...shape }: Shape & {
  radius: number
  top?: number
  height: number
  sides?: number
}) {
  return (
    <Drawn {...shape}>
      <cylinderGeometry args={[top, radius, height, sides]} />
    </Drawn>
  )
}
