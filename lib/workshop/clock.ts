/**
 * The time of the workshop. It changes on every frame, so it lives outside of
 * React: the scene and the chart listen to it and move only what they need.
 */
export class Clock {
  time = 0
  playing = false
  private end = 1
  private rate = 1
  private readonly listeners = new Set<() => void>()

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  /** A new schedule. A long one goes faster, so all take about the same. */
  load(makespan: number, seconds = 20) {
    this.end = makespan
    this.rate = makespan / seconds
    this.time = 0
    this.emit()
  }

  play() {
    if (this.time >= this.end) this.time = 0
    this.playing = true
    this.emit()
  }

  pause = () => {
    this.playing = false
    this.emit()
  }

  toggle = () => (this.playing ? this.pause() : this.play())

  /** Goes to a time, and stays there. */
  seek(time: number) {
    this.time = Math.min(this.end, Math.max(0, time))
    this.pause()
  }

  tick(seconds: number) {
    if (!this.playing) return
    this.time = Math.min(this.end, this.time + seconds * this.rate)
    if (this.time >= this.end) this.playing = false
    this.emit()
  }

  private emit() {
    this.listeners.forEach((listener) => listener())
  }
}
