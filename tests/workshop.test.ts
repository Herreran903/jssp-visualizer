import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { frameBox, PLAN, WORKSHOP } from '../lib/workshop/camera.ts'
import { Clock } from '../lib/workshop/clock.ts'
import { EXAMPLES, solutionOf } from '../lib/workshop/examples.ts'
import { layoutFor, placeOf } from '../lib/workshop/layout.ts'
import { readProblem, type Problem } from '../lib/workshop/problem.ts'
import { costOf, measure, orderOf, scheduleInOrder, stopOf } from '../lib/workshop/schedule.ts'
import type { Solution } from '../types/solution.ts'

const file = (path: string) => readFileSync(new URL(`../public${path}`, import.meta.url), 'utf8')
const problems = EXAMPLES.map((e) => readProblem(file(e.file)) as Problem)

/** Every order of the jobs. */
const orders = (n: number): number[][] =>
  n === 0 ? [[]] : orders(n - 1).flatMap((o) => Array.from({ length: n }, (_, i) => [...o.slice(0, i), n - 1, ...o.slice(i)]))

function checkRules(problem: Problem, { operations, makespan }: Solution) {
  for (const a of operations) {
    assert.ok(a.start >= 0 && a.end <= makespan)
    for (const b of operations) {
      if (a === b) continue
      const shared = a.machineId === b.machineId || a.jobId === b.jobId
      assert.ok(!shared || a.end <= b.start || b.end <= a.start, `${a.opId} and ${b.opId} overlap`)
      if (a.jobId === b.jobId && a.machineId < b.machineId) assert.ok(a.end <= b.start)
    }
    for (const w of problem.maintenance)
      assert.ok(w.machineId !== a.machineId || a.end <= w.start || w.end <= a.start)
  }
}

test('the examples and their stored solutions follow the rules', () => {
  EXAMPLES.forEach((example, i) => checkRules(problems[i], solutionOf(example, problems[i])))
  assert.deepEqual(
    EXAMPLES.map((e, i) => costOf(measure(problems[i], solutionOf(e, problems[i])))),
    [21, 26, 13]
  )
})

test('no order of the visitor is better than the solver, and one is as good', () => {
  EXAMPLES.forEach((example, i) => {
    const best = costOf(measure(problems[i], solutionOf(example, problems[i])))
    const costs = orders(problems[i].durations.length).map((order) => {
      const solution = scheduleInOrder(problems[i], order)
      checkRules(problems[i], solution)
      return costOf(measure(problems[i], solution))
    })
    assert.equal(Math.min(...costs), best, example.name)
  })
})

test('the files with comments are read too', () => {
  const m1 = readProblem(file('/instances/m1.dzn'))
  assert.deepEqual(m1?.durations, [[3, 2, 2], [2, 1, 4], [4, 3, 1]])
  assert.deepEqual(m1?.maintenance.map((w) => [w.machineId, w.start, w.end]), [['M1', 4, 6], ['M2', 7, 9]])
  assert.equal(readProblem('jobs = 2;'), null)
})

test('a job goes from the entry to each machine and to the exit', () => {
  const operations = solutionOf(EXAMPLES[1], problems[1]).operations.filter((o) => o.jobId === 'J1')
  const at = (t: number) => stopOf(operations, t)
  assert.deepEqual(at(0), { at: 'entry' })
  assert.deepEqual(at(3), { at: 'machine', machine: 0 })
  assert.deepEqual(at(8), { at: 'queue', machine: 1 })
  assert.deepEqual(at(18), { at: 'exit' })
})

test('the order of a solution is the one of the first starts', () => {
  assert.deepEqual(orderOf(solutionOf(EXAMPLES[1], problems[1])), [3, 0, 2, 1])
})

test('everything is on the floor and two machines never share a place', () => {
  for (let i = 2; i <= 41; i++) {
    const n = Math.floor(i / 2)
    const layout = layoutFor(n, i % 2 === 1)
    const spots = [...layout.machines, layout.entry, layout.exit]
    for (const { x, z } of spots) {
      assert.ok(Math.abs(x) < layout.width / 2 - 0.3, `${n} machines, x ${x}`)
      assert.ok(Math.abs(z) < layout.depth / 2 - 0.3, `${n} machines, z ${z}`)
    }
    spots.forEach((a, i) =>
      spots.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 2.2, `${n} machines are too close`))
    )
    assert.equal(placeOf(layout, { at: 'machine', machine: n - 1 }, 0)[0], layout.machines[n - 1].x)
  }
})

test('the workshop fits in the free part of the screen, from above and from a side', () => {
  const box = { width: 18, height: 2.6, depth: 13 }
  const free = { left: 40, right: 900, top: 60, bottom: 500 }
  for (const view of [PLAN, WORKSHOP]) {
    const { zoom } = frameBox(box, view, { width: 1440, height: 900 }, free)
    assert.ok(zoom > 10 && zoom * box.width <= 860 * 1.4)
  }
})

test('the clock stops at the end and starts again from 0', () => {
  const clock = new Clock()
  clock.load(10, 5)
  clock.play()
  clock.tick(2)
  assert.equal(clock.time, 4)
  clock.tick(9)
  assert.equal(clock.time, 10)
  assert.equal(clock.playing, false)
  clock.play()
  assert.equal(clock.time, 0)
  clock.seek(99)
  assert.equal(clock.time, 10)
})
