import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { Workshop } from '../components/workshop/Workshop'
import { EXAMPLES } from '../lib/workshop/examples'

export const dynamic = 'force-static'

export default async function Home() {
  const firstDzn = await readFile(path.join(process.cwd(), 'public', EXAMPLES[0].file), 'utf8')
  return <Workshop firstDzn={firstDzn} />
}
