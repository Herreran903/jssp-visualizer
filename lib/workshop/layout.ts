/**
 * FLOOR PLAN OF THE WORKSHOP
 *
 * The machines go in rows, and the work goes along them like a snake. x goes to
 * the right of the plan and z to its lower edge. One unit is about a metre.
 */
import type { Stop } from './schedule'

export type Point = [x: number, y: number, z: number]

const AISLE = { x: 5, z: 5.2 }
const MARGIN = { x: 3.4, z: 2.9 }
/** Side of a part, and the room that it takes. */
export const PART = 0.52
const SLOT = 0.78
/** Height of the surfaces where a part can be. */
export const SURFACE = { machine: 0.8, table: 0.72, pallet: 0.3 }

export interface Layout {
  /** Size of the floor. Its centre is at 0, 0. */
  width: number
  depth: number
  machines: { x: number; z: number; /** The way that the work goes. */ way: 1 | -1 }[]
  entry: { x: number; z: number }
  exit: { x: number; z: number }
  /** Centre of the door, in the left wall. */
  door: number
}

/** `tall` is for a screen that is higher than wide. */
export function layoutFor(machines: number, tall = false): Layout {
  const columns = Math.ceil(Math.sqrt(machines * (tall ? 0.7 : 1.4)))
  const rows = Math.ceil(machines / columns)
  const x = (column: number) => (column - (columns - 1) / 2) * AISLE.x + 0.6
  const z = (row: number) => (row - (rows - 1) / 2) * AISLE.z
  const placed = Array.from({ length: machines }, (_, i) => {
    const row = Math.floor(i / columns)
    const way = row % 2 ? -1 : 1
    const column = way > 0 ? i % columns : columns - 1 - (i % columns)
    return { x: x(column), z: z(row), way } as const
  })
  const last = placed[machines - 1]
  // With a free place at the end of the last row, the exit goes there.
  const inside = machines % columns !== 0
  return {
    width: columns * AISLE.x + MARGIN.x,
    depth: rows * AISLE.z + MARGIN.z,
    machines: placed,
    entry: { x: placed[0].x - AISLE.x * 0.76, z: placed[0].z },
    door: placed[0].z + AISLE.z * 0.48,
    exit: inside
      ? { x: last.x + last.way * AISLE.x, z: last.z + 0.4 }
      : { x: last.x + last.way * AISLE.x * 0.2, z: last.z + AISLE.z * 0.52 },
  }
}

/** The centre of a part. `slot` is its place in the queue, 0 is the next one. */
export function placeOf(layout: Layout, stop: Stop, slot: number): Point {
  const on = (surface: number, layer = 0) => surface + PART / 2 + layer * (PART + 0.06)
  // The rack and the pallet have two lines of four. The rest goes on top.
  const [line, column, layer] = [slot % 4, Math.floor(slot / 4) % 2, Math.floor(slot / 8)]
  const { entry, exit } = layout
  if (!('machine' in stop))
    return stop.at === 'entry'
      ? [entry.x + column * SLOT, on(SURFACE.table, layer), entry.z + (line - 1.5) * SLOT]
      : [exit.x + (line - 1.5) * SLOT, on(SURFACE.pallet, layer), exit.z + column * SLOT]
  const { x, z, way } = layout.machines[stop.machine]
  if (stop.at === 'machine') return [x, on(SURFACE.machine), z + 0.35]
  return [x - way * QUEUE, on(SURFACE.table, Math.floor(slot / 3)), z + 0.35 + ((slot % 3) - 1) * SLOT]
}

/** From a machine to the table where its next parts wait. */
export const QUEUE = 1.95

/** The path of the work on the floor, to draw it. */
export function pathOf({ entry, machines, exit }: Layout): Point[] {
  const front = 2.1
  const points = machines.map(({ x, z }): Point => [x, 0, z + front])
  return [[entry.x, 0, entry.z + front], ...points, [exit.x, 0, Math.max(exit.z, points[points.length - 1][2])]]
}
