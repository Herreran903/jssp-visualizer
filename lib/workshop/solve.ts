import type { SolutionEnvelope } from '../../types/api'
import type { SolverConfig } from '../../types/domain'
import type { Solution } from '../../types/solution'

export interface Solved {
  solution: Solution
  elapsedMs?: number
  /** It ended before its limit, so there is no better schedule. */
  proven: boolean
}

/** Asks the service for a schedule. The message of its errors is for the visitor. */
export async function solve(name: string, dzn: string, config: SolverConfig): Promise<Solved> {
  const form = new FormData()
  form.append('file', new File([dzn], `${name}.dzn`, { type: 'text/plain' }))
  form.append('instanceName', name)
  form.append('solverConfig', JSON.stringify(config))

  const answer = await fetch('/api/solve-once', { method: 'POST', body: form })
    .then(async (res) => ({ ok: res.ok, body: (await res.json()) as SolutionEnvelope & { detail?: string } }))
    .catch(() => null)
  if (!answer) throw new Error('El servidor no contestó. Prueba otra vez en un momento.')

  const { body, ok } = answer
  if (!ok || body.status !== 'COMPLETED' || !body.solution) {
    const reason = body.detail ?? body.logs?.at(-1)
    throw new Error(`El solver no devolvió un horario.${reason ? ` ${reason}` : ''}`)
  }
  const elapsedMs = body.meta?.elapsedMs
  // The service does not say if it looked at everything, but its time does.
  const proven = elapsedMs !== undefined && elapsedMs < config.timeLimitSec * 1000 && config.maxSolutions === 1
  return { solution: body.solution, elapsedMs, proven }
}
