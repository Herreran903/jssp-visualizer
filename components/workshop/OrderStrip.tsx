'use client'
import { useEffect, useRef, useState } from 'react'
import { pencil } from './palette'
import styles from './workshop.module.css'

const moved = (order: number[], from: number, to: number) => {
  const next = [...order]
  next.splice(Math.max(0, Math.min(order.length - 1, to)), 0, ...next.splice(from, 1))
  return next
}

/** The order of the jobs. The visitor changes it with a drag or with the arrow keys. */
export function OrderStrip({ order, onChange }: { order: number[]; onChange: (order: number[]) => void }) {
  const list = useRef<HTMLOListElement>(null)
  const [drag, setDrag] = useState<{ job: number; order: number[] } | null>(null)
  const focus = useRef<number | null>(null)
  const shown = drag?.order ?? order

  // To move a chip in the page takes its focus away.
  useEffect(() => {
    if (focus.current === null) return
    list.current?.querySelector<HTMLElement>(`[data-job="${focus.current}"]`)?.focus()
    focus.current = null
  })

  const placeAt = (x: number) => {
    const chips = [...(list.current?.children ?? [])].map((c) => c.getBoundingClientRect())
    const far = chips.map((c) => Math.abs((c.left + c.right) / 2 - x))
    return far.indexOf(Math.min(...far))
  }

  return (
    <ol ref={list} className={styles.order} data-dense={order.length > 9 || undefined} aria-label="Orden de los trabajos">
      {shown.map((job, place) => (
        <li key={job}>
          <button
            type="button"
            data-job={job}
            data-held={drag?.job === job || undefined}
            style={{ background: pencil(job) }}
            aria-label={`Trabajo ${job + 1}, puesto ${place + 1} de ${order.length}. Muévelo con las flechas.`}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              setDrag({ job, order })
            }}
            onPointerMove={(e) => {
              if (!drag) return
              const to = placeAt(e.clientX)
              const from = drag.order.indexOf(drag.job)
              if (to !== from) setDrag({ ...drag, order: moved(drag.order, from, to) })
            }}
            onPointerUp={() => {
              if (drag && drag.order.join() !== order.join()) onChange(drag.order)
              setDrag(null)
            }}
            onPointerCancel={() => setDrag(null)}
            onKeyDown={(e) => {
              const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
              if (!step || order[place + step] === undefined) return
              e.preventDefault()
              focus.current = job
              onChange(moved(order, place, place + step))
            }}
          >
            {job + 1}
          </button>
        </li>
      ))}
    </ol>
  )
}
