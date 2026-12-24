'use client'
import dynamic from 'next/dynamic'
import { Component, useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { Frame } from '../../lib/workshop/camera'
import type { Clock } from '../../lib/workshop/clock'
import { orderOf } from '../../lib/workshop/schedule'
import { OrderStrip } from './OrderStrip'
import { Statistics } from './Statistics'
import { Timeline } from './Timeline'
import { TitleBlock } from './TitleBlock'
import { useWorkshop, type WorkshopState } from './useWorkshop'
import styles from './workshop.module.css'

const Scene = dynamic(() => import('./scene/Scene'), { ssr: false })

const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL

/** A shorter wait needs no explanation. */
const LONG_WAIT = 4

/** On a small screen only one of the two is shown. */
type Panel = 'settings' | 'stats'

export function Workshop({ firstDzn }: { firstDzn: string }) {
  const calm = useCalm()
  const workshop = useWorkshop(firstDzn, calm)
  const { clock, sheet, solution } = workshop
  const [entered, setEntered] = useState(false)
  const [awake, setAwake] = useState(!BACKEND)
  const [raised, setRaised] = useState(false)
  const [panel, setPanel] = useState<Panel>('settings')
  const [open, setOpen] = useState(false)
  const file = useRef<HTMLDialogElement>(null)
  const { root, stage, free, tall } = useFree(entered)
  useTicker(clock)

  const enter = () => {
    setEntered(true)
    setRaised(true)
    // The service sleeps when nobody uses it. This wakes it up before it is needed.
    if (BACKEND) fetch(BACKEND, { mode: 'no-cors' }).then(() => setAwake(true), () => {})
    setTimeout(workshop.start, 1500)
  }

  const show = (next: Panel) => {
    setPanel(next)
    setOpen(true)
  }
  const resolve = () => workshop.run().then(() => setPanel('stats'))

  const jobs = sheet.problem.durations.length
  const machines = sheet.problem.durations[0].length
  const extent = Math.max(
    sheet.solver?.makespan ?? 0,
    sheet.visitor?.makespan ?? 0,
    ...(sheet.problem.dueDates ?? [])
  )

  return (
    <main ref={root} className={styles.sheet} data-entered={entered || undefined}>
      <Marks />
      <div className={styles.scene} aria-hidden data-door={!entered || undefined} onClick={entered ? undefined : enter}>
        <WithoutWebGL>
          {free && <Scene solution={solution} jobs={jobs} clock={clock} inside={raised} calm={calm} free={free} tall={tall} />}
        </WithoutWebGL>
      </div>
      <header className={styles.header}>
        <h1>Job Shop</h1>
        {entered && (
          <button type="button" className={styles.view} onClick={() => setRaised(!raised)}>
            {raised ? 'Ver el plano' : 'Ver el taller'}
          </button>
        )}
      </header>
      <div ref={stage} className={styles.stage} />

      {!entered && (
        <section className={styles.intro}>
          <p>
            {jobs} trabajos pasan por {machines} máquinas y cada máquina hace uno a la vez.{' '}
            {sheet.problem.dueDates
              ? 'El orden decide cuáles se entregan tarde.'
              : 'El orden decide a qué hora termina el último.'}
          </p>
          <button type="button" onClick={enter}>Entrar al taller</button>
        </section>
      )}

      {entered && (
        <>
          <section className={styles.line} aria-label="Horario">
            <div className={styles.controls}>
              <PlayButton clock={clock} />
              <Authors workshop={workshop} />
              <OrderStrip order={orderOf(solution)} onChange={workshop.reorder} />
            </div>
            <Timeline problem={sheet.problem} solution={solution} extent={extent} clock={clock} />
            <Message workshop={workshop} awake={awake} />
            <div className={styles.bar}>
              <button type="button" onClick={() => show('settings')}>Ajustes</button>
              <button type="button" onClick={() => show('stats')}>Estadísticas</button>
              <button type="button" className={styles.solve} onClick={resolve} disabled={workshop.solving}>
                {workshop.solving ? 'Resolviendo' : 'Resolver'}
              </button>
            </div>
          </section>
          <aside className={styles.corner} data-open={open || undefined} data-panel={panel} aria-label="Ajustes y estadísticas">
            <div className={styles.tabs}>
              {([['settings', 'Ajustes'], ['stats', 'Estadísticas']] as const).map(([key, name]) => (
                <button key={key} type="button" aria-pressed={panel === key} onClick={() => setPanel(key)}>{name}</button>
              ))}
              <button type="button" className={styles.close} onClick={() => setOpen(false)}>Cerrar</button>
            </div>
            <Statistics workshop={workshop} />
            <TitleBlock workshop={workshop} onSolve={resolve} onFile={() => file.current?.showModal()} />
          </aside>
        </>
      )}

      <dialog ref={file} className={styles.file} onClick={(e) => e.target === file.current && file.current.close()}>
        <div>
          <h2>{sheet.name}</h2>
          <form method="dialog"><button>Cerrar</button></form>
          <pre>{sheet.dzn}</pre>
        </div>
      </dialog>
    </main>
  )
}

/** The two schedules, with what each one costs. */
function Authors({ workshop: { costs, sheet, follow } }: { workshop: WorkshopState }) {
  const what = sheet.problem.dueDates ? 'de tardanza' : 'de duración'
  return (
    <div className={styles.authors} role="group" aria-label="Horario que sigue el taller">
      {([['solver', 'Solver'], ['visitor', 'Tu orden']] as const).map(([author, name]) => (
        <button
          key={author}
          type="button"
          aria-pressed={sheet.author === author}
          disabled={costs[author] === null}
          onClick={() => follow(author)}
        >
          {name} {costs[author] !== null && <b aria-label={`${costs[author]} ${what}`}>{costs[author]}</b>}
        </button>
      ))}
    </div>
  )
}

/** What happens with the service, or how the visitor does against the solver. */
function Message({ workshop, awake }: { workshop: WorkshopState; awake: boolean }) {
  const { solving, error, costs, sheet, config } = workshop
  const seconds = useSeconds(solving)
  const { solver, visitor } = costs
  const unit = sheet.problem.dueDates ? 'de tardanza' : 'de duración'
  let text = 'Arrastra los trabajos para cambiar el orden y trata de bajar la cifra.'
  if (solver === null) text = 'Arrastra los trabajos para bajar la cifra, o resuélvelo y compara.'
  if (error) text = error
  else if (solving)
    text =
      seconds < LONG_WAIT
        ? 'Buscando el mejor horario.'
        : awake
        ? `Buscando el mejor horario por ${config.timeLimitSec} segundos como mucho. Van ${seconds}.`
        : `El servidor gratuito se está despertando y puede tardar un minuto. Van ${seconds}.`
  else if (solver !== null && visitor !== null)
    text =
      visitor < solver
        ? `Le ganaste al solver, ${visitor} ${unit} contra ${solver}.`
        : visitor === solver
        ? `Tu orden iguala al solver con ${visitor} ${unit}.`
        : `Tu orden suma ${visitor} ${unit}. El solver llegó a ${solver}.`
  else if (solver !== null && !sheet.proven)
    text = `El solver llegó a ${solver} ${unit} y se le acabó el tiempo. Arrastra los trabajos, porque puedes ganarle.`
  return <p className={styles.message} role="status" data-error={error ? true : undefined}>{text}</p>
}

function PlayButton({ clock }: { clock: Clock }) {
  const playing = useSyncExternalStore(clock.subscribe, () => clock.playing, () => false)
  return (
    <button type="button" className={styles.play} onClick={clock.toggle} aria-label={playing ? 'Pausar' : 'Reproducir'}>
      <svg viewBox="0 0 20 20" aria-hidden>
        {playing ? <path d="M6 4v12M14 4v12" /> : <path d="M6 3.5 16 10 6 16.5Z" />}
      </svg>
    </button>
  )
}

/** The letters and the numbers of the edge of a sheet, to say where something is. */
function Marks() {
  return (
    <div className={styles.marks} aria-hidden>
      <div>{[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <span key={n}>{n}</span>)}</div>
      <div>{['A', 'B', 'C', 'D', 'E'].map((n) => <span key={n}>{n}</span>)}</div>
    </div>
  )
}

/** Without WebGL there is no workshop, but the schedule works. */
class WithoutWebGL extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  render() {
    return this.state.failed ? (
      <p className={styles.failed}>Este navegador no puede dibujar el taller. El horario funciona igual.</p>
    ) : (
      this.props.children
    )
  }
}

/** The visitor asked their system for less movement. */
function useCalm() {
  const query = '(prefers-reduced-motion: reduce)'
  return useSyncExternalStore(
    (listener) => {
      const media = matchMedia(query)
      media.addEventListener('change', listener)
      return () => media.removeEventListener('change', listener)
    },
    () => matchMedia(query).matches,
    () => false
  )
}

/** The part of the sheet that the panels leave free, px from its corner. */
function useFree(entered: boolean) {
  const root = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [free, setFree] = useState<Frame | null>(null)
  const [tall, setTall] = useState(false)
  const look = useCallback(() => {
    if (!root.current || !stage.current) return
    const [all, part] = [root.current.getBoundingClientRect(), stage.current.getBoundingClientRect()]
    setTall(all.width < all.height)
    setFree({
      left: part.left - all.left,
      right: part.right - all.left,
      top: part.top - all.top,
      bottom: part.bottom - all.top,
    })
  }, [])
  useEffect(() => {
    const observer = new ResizeObserver(look)
    observer.observe(stage.current as Element)
    observer.observe(root.current as Element)
    return () => observer.disconnect()
  }, [look, entered])
  return { root, stage, free, tall }
}

/** Moves the clock while it plays. */
function useTicker(clock: Clock) {
  useEffect(() => {
    let frame = 0
    let last = 0
    const step = (now: number) => {
      // After a while in another tab it goes on from the same place.
      clock.tick(Math.min(0.1, (now - last) / 1000))
      last = now
      frame = clock.playing ? requestAnimationFrame(step) : 0
    }
    const wake = () => {
      if (!clock.playing || frame) return
      last = performance.now()
      frame = requestAnimationFrame(step)
    }
    const forget = clock.subscribe(wake)
    return () => {
      forget()
      cancelAnimationFrame(frame)
    }
  }, [clock])
}

/** Seconds since something began, or 0. */
function useSeconds(active: boolean) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (!active) return
    const start = Date.now()
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 500)
    return () => {
      clearInterval(timer)
      setSeconds(0)
    }
  }, [active])
  return seconds
}
