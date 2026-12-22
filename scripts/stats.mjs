import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { neon } from '@neondatabase/serverless'
import { computeStats, findKnownSections } from './stats-lib.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))

function fail(message) {
  console.error(message)
  process.exit(1)
}

function loadEnvFile(file) {
  let text
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    return {}
  }
  const env = {}
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (!m || line.trimStart().startsWith('#')) continue
    let value = m[2]
    const q = value[0]
    if ((q === '"' || q === "'") && value.length > 1 && value.endsWith(q)) value = value.slice(1, -1)
    env[m[1]] = value
  }
  return env
}

function parseDays(argv) {
  const i = argv.indexOf('--days')
  if (i === -1) return 30
  const raw = argv[i + 1]
  if (!/^\d+$/.test(raw ?? '')) fail('--days needs a whole number from 1 to 3650.')
  const days = Number(raw)
  if (days < 1 || days > 3650) fail('--days must be between 1 and 3650.')
  return days
}

const days = parseDays(process.argv.slice(2))
const url = process.env.DATABASE_URL || loadEnvFile(join(root, '.env.local')).DATABASE_URL
if (!url) {
  fail('DATABASE_URL not found. Run `vercel env pull .env.local` in the project root, then try again.')
}

const sql = neon(url)
const rows = await sql`select id, ts, visit, type, path, target, extra from events where ts > now() - make_interval(days => ${days}) order by id`

const stats = computeStats(rows, findKnownSections(join(root, 'src')))

const pct = (x) => `${(x * 100).toFixed(1)}%`
function table(title, headers, data) {
  console.log(`\n${title}`)
  if (!data.length) return console.log('  (none)')
  const all = [headers, ...data]
  const widths = headers.map((_, c) => Math.max(...all.map((r) => String(r[c]).length)))
  const fmt = (r) =>
    '  ' + r.map((cell, c) => (c === 0 ? String(cell).padEnd(widths[c]) : String(cell).padStart(widths[c]))).join('  ').trimEnd()
  console.log(fmt(headers))
  data.forEach((r) => console.log(fmt(r)))
}

console.log(`Stats for the last ${days} days: ${stats.visits} visits, ${rows.length} events`)

table(
  'Top clicks',
  ['target', 'clicks', 'visits'],
  stats.topClicks.map((c) => [c.target, c.count, c.visits]),
)
table(
  'Section reach (least reached first)',
  ['section', 'visits', 'share', ''],
  stats.sectionReach.map((s) => [s.name, s.visits, pct(s.share), s.visits === 0 ? 'NEVER SEEN' : '']),
)
table('Bounce rate', ['bounces', 'visits', 'rate'], [[stats.bounce.bounces, stats.bounce.visits, pct(stats.bounce.rate)]])
table(
  'Exit sections (deepest section on last leave)',
  ['section', 'visits'],
  stats.exits.map((e) => [e.name, e.count]),
)
