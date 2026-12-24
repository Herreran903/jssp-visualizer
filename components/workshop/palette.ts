/** Blueprint colours, for the parts that CSS does not reach. */
export const INK = '#eaf2fc'
export const PAPER = '#1b477f'
export const FACE = '#2a5fa3'
export const FLOOR = '#215391'
export const LATE = '#ff7b6b'

/** Colour pencils, one per job. Red is only for what is late. */
const PENCILS = [
  '#ffd45e', '#7fe0b0', '#c9a8ff', '#6fd0ff', '#ff9ecb',
  '#d6e36a', '#ffb35c', '#a9c0ff', '#f2e3c0', '#5fd6d0',
  '#d9a441', '#4fb387', '#a27be6', '#3fa3dc', '#e0699f',
  '#a5b53f', '#d98a3a', '#7f97e8', '#c4ad7c', '#38aaa4',
]
export const pencil = (job: number) => PENCILS[job % PENCILS.length]
