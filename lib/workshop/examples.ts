import type { Problem } from './problem'
import { solutionFrom } from './schedule.ts'

/**
 * Instances of public/instances that come with their solution, so the workshop
 * can start without waiting for the service. The starts are the output of the
 * models of modelos/, and Gecode and Chuffed proved the same optimum.
 */
export interface Example {
  id: string
  name: string
  file: string
  starts: number[][]
}

export const EXAMPLES: Example[] = [
  {
    id: 'example-5x5',
    name: 'Entregas, 5 × 5',
    file: '/instances/entregas-5x5.dzn',
    starts: [
      [1, 2, 6, 11, 17],
      [2, 6, 11, 18, 23],
      [5, 9, 18, 22, 26],
      [0, 1, 2, 3, 9],
      [9, 16, 22, 26, 30],
    ],
  },
  {
    id: 'example-4x3',
    name: 'Mantenimiento, 4 × 3',
    file: '/instances/mantenimiento-4x3.dzn',
    starts: [
      [3, 11, 14],
      [13, 17, 23],
      [8, 14, 18],
      [0, 3, 7],
    ],
  },
  {
    id: 'example-3x3',
    name: 'Entregas, 3 × 3',
    file: '/instances/m2.dzn',
    starts: [
      [6, 9, 11],
      [0, 2, 3],
      [2, 6, 9],
    ],
  },
]

export const solutionOf = (example: Example, problem: Problem) => solutionFrom(problem, example.starts)
