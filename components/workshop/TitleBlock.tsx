'use client'
import { useRef } from 'react'
import { jsspResultToCSV } from '../../lib/jssp-result-to-csv'
import { EXAMPLES } from '../../lib/workshop/examples'
import { generatedId, generatedName, LARGEST, readGeneratedId, SIZES, SMALLEST, type Size } from '../../lib/workshop/generate'
import { measure } from '../../lib/workshop/schedule'
import type { ProblemType, SolverConfig } from '../../types/domain'
import type { WorkshopState } from './useWorkshop'
import styles from './workshop.module.css'

export const SOLVERS = { chuffed: 'Chuffed', gecode: 'Gecode', 'or-tools': 'OR-Tools' }
export const VARIABLES = {
  first_fail: 'Dominio más pequeño',
  input_order: 'Orden de entrada',
  smallest: 'Menor valor',
  largest: 'Mayor valor',
  dom_w_deg: 'Dominio entre conflictos',
  impact: 'Impacto',
  activity: 'Actividad',
}
const VALUES = {
  indomain_min: 'Mínimo',
  indomain_max: 'Máximo',
  indomain_middle: 'Medio',
  indomain_median: 'Mediana',
  indomain_random: 'Al azar',
  indomain_split: 'Partir en dos',
}
const PROBLEMS = { tardanza_ponderada: 'Tardanza ponderada', jssp_maint: 'Con mantenimiento' }

/** Seconds. The page waits for the service for one minute at most. */
const LIMIT = 45

function download(name: string, text: string, type: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type }))
  link.download = name
  link.click()
  URL.revokeObjectURL(link.href)
}

/** The box of the corner of a blueprint. Here it says what to solve, and how. */
export function TitleBlock({ workshop, onSolve, onFile }: {
  workshop: WorkshopState
  onSolve: () => void
  onFile: () => void
}) {
  const { sheet, solution, config, changeConfig, instances, solving } = workshop
  const picker = useRef<HTMLInputElement>(null)
  const metrics = measure(sheet.problem, solution)
  const { type, durations } = sheet.problem
  const size: Size = { jobs: durations.length, machines: durations[0].length }
  const sizes = SIZES.map((s) => ({ id: generatedId(type, s), name: generatedName(type, s) }))
  const isOther = readGeneratedId(sheet.id) !== null && !sizes.some((s) => s.id === sheet.id)
  const isOwn = instances.some((i) => i.id === sheet.id)
  const result = {
    status: 'COMPLETED',
    solution: { ...solution, stats: { ...solution.stats, w: metrics.weighted } },
    meta: { instanceId: sheet.id, instanceName: sheet.name, modelId: sheet.problem.type },
  }

  const pick = <K extends 'solver' | 'searchHeuristic' | 'valueChoice'>(
    label: string,
    key: K,
    options: Record<SolverConfig[K], string>
  ) => (
    <label className={styles.field}>
      <span>{label}</span>
      <select value={config[key]} onChange={(e) => changeConfig({ [key]: e.target.value })}>
        {Object.entries<string>(options).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
      </select>
    </label>
  )

  return (
    <div className={styles.block}>
      <label className={styles.field}>
        <span>Instancia</span>
        <select value={sheet.id} onChange={(e) => workshop.choose(e.target.value)}>
          {EXAMPLES.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          {sizes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          {isOther && <option value={sheet.id}>{sheet.name}</option>}
          {instances.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
        </select>
      </label>
      <div className={styles.links}>
        <button type="button" onClick={() => picker.current?.click()}>Subir .dzn</button>
        <button type="button" onClick={onFile}>Ver archivo</button>
        {isOwn && <button type="button" onClick={workshop.remove}>Borrar</button>}
        <input
          ref={picker}
          type="file"
          accept=".dzn"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) workshop.upload(file)
            e.target.value = ''
          }}
        />
      </div>
      <div className={styles.size}>
        {([['jobs', 'Trabajos'], ['machines', 'Máquinas']] as const).map(([key, name]) => (
          <div key={key} role="group" aria-label={`${name}, ${size[key]}`}>
            <span>{name}</span>
            <button
              type="button"
              aria-label={`Quitar ${name.toLowerCase()}`}
              disabled={size[key] <= SMALLEST[key]}
              onClick={() => workshop.resize(type, { ...size, [key]: size[key] - 1 })}
            >
              −
            </button>
            <b>{size[key]}</b>
            <button
              type="button"
              aria-label={`Agregar ${name.toLowerCase()}`}
              disabled={size[key] >= LARGEST[key]}
              onClick={() => workshop.resize(type, { ...size, [key]: size[key] + 1 })}
            >
              +
            </button>
          </div>
        ))}
      </div>
      <label className={styles.field}>
        <span>Problema</span>
        <select value={type} onChange={(e) => workshop.resize(e.target.value as ProblemType, size)}>
          {Object.entries(PROBLEMS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
      </label>
      {pick('Solver', 'solver', SOLVERS)}
      {pick('Variable', 'searchHeuristic', VARIABLES)}
      {pick('Valor', 'valueChoice', VALUES)}
      <label className={styles.field}>
        <span>Límite en segundos</span>
        <input
          type="number"
          min={1}
          max={LIMIT}
          value={config.timeLimitSec}
          onChange={(e) => changeConfig({ timeLimitSec: Math.max(1, Math.min(LIMIT, Number(e.target.value))) })}
        />
      </label>
      <button type="button" className={styles.solve} onClick={onSolve} disabled={solving}>
        {solving ? 'Resolviendo' : 'Resolver'}
      </button>
      <div className={styles.links}>
        <button type="button" onClick={() => download(`${sheet.name}.csv`, jsspResultToCSV(result), 'text/csv')}>CSV</button>
        <button type="button" onClick={() => download(`${sheet.name}.json`, JSON.stringify(result, null, 2), 'application/json')}>JSON</button>
        <a href="https://github.com/Herreran903/jssp-visualizer" target="_blank" rel="noreferrer">Código</a>
      </div>
    </div>
  )
}
