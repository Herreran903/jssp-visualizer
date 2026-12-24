'use client'
import { useRef } from 'react'
import { jsspResultToCSV } from '../../lib/jssp-result-to-csv'
import { EXAMPLES } from '../../lib/workshop/examples'
import { measure } from '../../lib/workshop/schedule'
import type { SolverConfig } from '../../types/domain'
import type { WorkshopState } from './useWorkshop'
import styles from './workshop.module.css'

const SOLVERS = { chuffed: 'Chuffed', gecode: 'Gecode', 'or-tools': 'OR-Tools' }
const VARIABLES = {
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

function download(name: string, text: string, type: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type }))
  link.download = name
  link.click()
  URL.revokeObjectURL(link.href)
}

/** The box of the corner of a blueprint. Here it says what to solve, and how. */
export function TitleBlock({ workshop, onFile }: { workshop: WorkshopState; onFile: () => void }) {
  const { sheet, solution, config, changeConfig, instances, solving } = workshop
  const picker = useRef<HTMLInputElement>(null)
  const metrics = measure(sheet.problem, solution)
  const isExample = EXAMPLES.some((e) => e.id === sheet.id)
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
          {instances.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
        </select>
      </label>
      <div className={styles.links}>
        <button type="button" onClick={() => picker.current?.click()}>Subir .dzn</button>
        <button type="button" onClick={onFile}>Ver archivo</button>
        {!isExample && <button type="button" onClick={workshop.remove}>Borrar</button>}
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
      <div className={styles.field}>
        <span>Problema</span>
        <output>{PROBLEMS[sheet.problem.type]}</output>
      </div>
      {pick('Solver', 'solver', SOLVERS)}
      {pick('Variable', 'searchHeuristic', VARIABLES)}
      {pick('Valor', 'valueChoice', VALUES)}
      <label className={styles.field}>
        <span>Límite en segundos</span>
        <input
          type="number"
          min={1}
          max={300}
          value={config.timeLimitSec}
          onChange={(e) => changeConfig({ timeLimitSec: Math.max(1, Number(e.target.value)) })}
        />
      </label>
      <button type="button" className={styles.solve} onClick={workshop.run} disabled={solving}>
        {solving ? 'Resolviendo' : 'Resolver'}
      </button>
      <dl className={styles.metrics}>
        <div><dt>Fin</dt><dd>{metrics.makespan}</dd></div>
        {metrics.weighted !== undefined && <div><dt>Tardanza</dt><dd>{metrics.weighted}</dd></div>}
        {metrics.late !== undefined && <div><dt>Tarde</dt><dd>{metrics.late}</dd></div>}
        <div><dt>Uso</dt><dd>{Math.round(metrics.busy * 100)}%</dd></div>
      </dl>
      {sheet.runs.length > 0 && (
        <ol className={styles.runs} aria-label="Últimas soluciones">
          {sheet.runs.slice(-3).map((run, i) => (
            <li key={i}>
              <span>{SOLVERS[run.config.solver]}, {VARIABLES[run.config.searchHeuristic].toLowerCase()}</span>
              <b>{run.cost}</b>
              <span>{run.elapsedMs === undefined ? '' : `${(run.elapsedMs / 1000).toFixed(2)} s`}</span>
            </li>
          ))}
        </ol>
      )}
      <div className={styles.links}>
        <button type="button" onClick={() => download(`${sheet.name}.csv`, jsspResultToCSV(result), 'text/csv')}>CSV</button>
        <button type="button" onClick={() => download(`${sheet.name}.json`, JSON.stringify(result, null, 2), 'application/json')}>JSON</button>
        <a href="https://github.com/Herreran903/jssp-visualizer" target="_blank" rel="noreferrer">Código</a>
      </div>
    </div>
  )
}
