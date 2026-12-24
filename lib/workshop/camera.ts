/**
 * The camera of the workshop. It has no perspective, as in a technical drawing,
 * so the same scene is the floor plan from above and the workshop from a side.
 */
export interface View {
  /** Angle from the vertical. 0 looks at the plan from above. */
  tilt: number
  /** Turn around the vertical. */
  turn: number
}
export interface Box {
  width: number
  height: number
  depth: number
}
/** Free part of the screen, px. */
export interface Frame {
  left: number
  right: number
  top: number
  bottom: number
}
type Vector = [number, number, number]

export const PLAN: View = { tilt: 0.0001, turn: 0 }
export const WORKSHOP: View = { tilt: 0.95, turn: 0.6 }
/** On a phone the floor is long, and a small turn keeps it large. */
export const WORKSHOP_TALL: View = { tilt: 0.75, turn: 0.26 }

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

export const between = (a: View, b: View, part: number): View => ({
  tilt: a.tilt + (b.tilt - a.tilt) * part,
  turn: a.turn + (b.turn - a.turn) * part,
})

/** Where to put the camera, and its px per unit, so the box fills the frame. */
export function frameBox(box: Box, view: View, screen: { width: number; height: number }, free: Frame) {
  const [st, ct, sa, ca] = [Math.sin(view.tilt), Math.cos(view.tilt), Math.sin(view.turn), Math.cos(view.turn)]
  const back: Vector = [st * sa, ct, st * ca]
  const right: Vector = [ca, 0, -sa]
  const up: Vector = [-ct * sa, st, -ct * ca]
  const corners = [-0.5, 0.5].flatMap((x) =>
    [0, 1].flatMap((y) => [-0.5, 0.5].map((z): Vector => [x * box.width, y * box.height, z * box.depth]))
  )
  const range = (axis: Vector) => {
    const all = corners.map((c) => dot(c, axis))
    return [Math.min(...all), Math.max(...all)]
  }
  const [[x0, x1], [y0, y1]] = [range(right), range(up)]
  const zoom = Math.max(
    1,
    Math.min((free.right - free.left) / (x1 - x0), (free.bottom - free.top) / (y1 - y0))
  )
  // The centre of the screen is not the centre of the free part.
  const x = (x0 + x1) / 2 - ((free.left + free.right) / 2 - screen.width / 2) / zoom
  const y = (y0 + y1) / 2 + ((free.top + free.bottom) / 2 - screen.height / 2) / zoom
  const position = back.map((b, i) => b * 60 + right[i] * x + up[i] * y) as Vector
  return { position, up, zoom, back }
}
