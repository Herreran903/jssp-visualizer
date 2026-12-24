'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import useInstances from '../../hooks/useInstances'
import { parseDZN } from '../../lib/dzn-parser'
import { Clock } from '../../lib/workshop/clock'
import { EXAMPLES, solutionOf } from '../../lib/workshop/examples'
import { allowed, generate, generatedId, generatedName, readGeneratedId, type Size } from '../../lib/workshop/generate'
import { readProblem, typeOf, withoutComments, type Problem } from '../../lib/workshop/problem'
import { costOf, measure, scheduleInOrder } from '../../lib/workshop/schedule'
import { solve } from '../../lib/workshop/solve'
import type { ProblemType, SolverConfig } from '../../types/domain'
import type { Solution } from '../../types/solution'

const CONFIG_KEY = 'jssp:solverConfig'
const DEFAULT_CONFIG: SolverConfig = {
  problemType: 'tardanza_ponderada',
  solver: 'chuffed',
  searchHeuristic: 'first_fail',
  valueChoice: 'indomain_min',
  timeLimitSec: 30,
  maxSolutions: 1,
}

/** Who made the schedule that the workshop follows. */
export type Author = 'solver' | 'visitor'

/** One answer of the solver, to compare them. */
export interface Run {
  config: SolverConfig
  cost: number
  elapsedMs?: number
  /** No schedule is better. */
  proven: boolean
}

interface Sheet {
  id: string
  name: string
  dzn: string
  problem: Problem
  solver: Solution | null
  /** Nobody can do better than the solver. */
  proven: boolean
  visitor: Solution | null
  author: Author
  runs: Run[]
}

function sheetOf(id: string, name: string, dzn: string): Sheet | null {
  const problem = readProblem(dzn)
  if (!problem) return null
  const example = EXAMPLES.find((e) => e.id === id)
  const inOrder = scheduleInOrder(problem, problem.durations.map((_, job) => job))
  return {
    id,
    name,
    dzn,
    problem,
    solver: example ? solutionOf(example, problem) : null,
    proven: example !== undefined,
    visitor: example ? null : inOrder,
    author: example ? 'solver' : 'visitor',
    runs: [],
  }
}

const whatIsWrong = (dzn: string) => {
  const { errors, warnings } = parseDZN(withoutComments(dzn), typeOf(dzn))
  return errors[0] ?? warnings[0] ?? 'Los números no cuadran con el tamaño del problema.'
}

/** `calm` is for who wants no movement: the workshop does not start by itself. */
export function useWorkshop(firstDzn: string, calm: boolean) {
  const { instances, uploadInstance, getContent, deleteInstance } = useInstances()
  const [clock] = useState(() => new Clock())
  const [sheet, setSheet] = useState(() => sheetOf(EXAMPLES[0].id, EXAMPLES[0].name, firstDzn) as Sheet)
  const [config, setConfig] = useState(DEFAULT_CONFIG)
  const [solving, setSolving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CONFIG_KEY)
      // The storage is not there on the server, so it is read after the first paint.
      if (saved) setConfig({ ...DEFAULT_CONFIG, ...JSON.parse(saved) })
    } catch {}
  }, [])

  const changeConfig = useCallback((change: Partial<SolverConfig>) => {
    setConfig((before) => {
      const next = { ...before, ...change }
      localStorage.setItem(CONFIG_KEY, JSON.stringify(next))
      return next
    })
  }, [])

  const solution = (sheet.author === 'solver' ? sheet.solver : sheet.visitor) as Solution
  // A long schedule takes longer, up to one minute, so the eye can follow it.
  useEffect(
    () => clock.load(solution.makespan, Math.max(20, Math.min(60, solution.makespan * 0.2))),
    [clock, solution]
  )

  const open = useCallback((id: string, name: string, dzn: string) => {
    const next = sheetOf(id, name, dzn)
    setError(next ? null : `No pude leer ${name}. ${whatIsWrong(dzn)}`)
    if (next) setSheet(next)
    return next !== null
  }, [])

  const choose = useCallback(
    async (id: string) => {
      const generated = readGeneratedId(id)
      if (generated) {
        open(id, generatedName(generated.type, generated.size), generate(generated.type, generated.size))
        return
      }
      const example = EXAMPLES.find((e) => e.id === id)
      const saved = instances.find((i) => i.id === id)
      const dzn = example ? await fetch(example.file).then((r) => r.text()) : await getContent(id)
      if (dzn) open(id, example?.name ?? saved?.name ?? id, dzn)
    },
    [instances, getContent, open]
  )

  const upload = useCallback(
    async (file: File) => {
      const dzn = await file.text()
      if (!readProblem(dzn)) {
        setError(`No pude leer ${file.name}. ${whatIsWrong(dzn)}`)
        return
      }
      const id = await uploadInstance(file, typeOf(dzn))
      open(id, file.name.replace(/\.dzn$/i, ''), dzn)
    },
    [uploadInstance, open]
  )

  const remove = useCallback(async () => {
    await deleteInstance(sheet.id)
    await choose(EXAMPLES[0].id)
  }, [deleteInstance, sheet.id, choose])

  const start = useCallback(() => {
    if (!calm) clock.play()
  }, [calm, clock])

  /** Opens the generated problem of that type and size. */
  const resize = useCallback(
    (type: ProblemType, size: Size) => {
      const next = allowed(size)
      open(generatedId(type, next), generatedName(type, next), generate(type, next))
      start()
    },
    [open, start]
  )

  const reorder = useCallback(
    (order: number[]) => {
      setSheet((s) => ({ ...s, visitor: scheduleInOrder(s.problem, order), author: 'visitor' }))
      start()
    },
    [start]
  )

  const follow = useCallback(
    (author: Author) => {
      setSheet((s) => ({ ...s, author }))
      start()
    },
    [start]
  )

  const run = useCallback(async () => {
    const { id, name, dzn, problem } = sheet
    setSolving(true)
    setError(null)
    try {
      const used = { ...config, problemType: problem.type }
      const { solution, elapsedMs, proven } = await solve(name, dzn, used)
      const cost = costOf(measure(problem, solution))
      setSheet((s) =>
        // The visitor can open another instance while the service works.
        s.id !== id
          ? s
          : { ...s, solver: solution, proven, author: 'solver', runs: [...s.runs, { config: used, cost, elapsedMs, proven }] }
      )
      start()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSolving(false)
    }
  }, [sheet, config, start])

  const costs = useMemo(() => {
    const cost = (s: Solution | null) => (s ? costOf(measure(sheet.problem, s)) : null)
    return { solver: cost(sheet.solver), visitor: cost(sheet.visitor) }
  }, [sheet])

  return {
    clock, sheet, solution, costs, instances,
    config, changeConfig,
    solving, error,
    choose, upload, remove, resize, reorder, follow, run, start,
  }
}

export type WorkshopState = ReturnType<typeof useWorkshop>
