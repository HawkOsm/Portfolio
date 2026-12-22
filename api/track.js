import { neon } from '@neondatabase/serverless'
import { validateBatch, MAX_BODY_BYTES } from './_lib/validate.js'

// One round trip for the whole batch: parallel arrays expanded with unnest.
async function defaultInsertEvents(visit, rows) {
  const sql = neon(process.env.DATABASE_URL)
  await sql`
    insert into events (visit, type, path, target, extra)
    select ${visit}, t.type, t.path, t.target, t.extra::jsonb
    from unnest(
      ${rows.map((r) => r.type)}::text[],
      ${rows.map((r) => r.path)}::text[],
      ${rows.map((r) => r.target)}::text[],
      ${rows.map((r) => (r.extra ? JSON.stringify(r.extra) : null))}::text[]
    ) as t(type, path, target, extra)
  `
}

function sameOrigin(req) {
  const origin = req.headers?.origin
  const host = req.headers?.host
  if (!origin || !host) return false
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

export function createHandler({ insertEvents }) {
  return async function handler(req, res) {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      return res.status(405).end()
    }
    if (!sameOrigin(req)) return res.status(403).end()

    let body = req.body
    const raw = typeof body === 'string' ? body : JSON.stringify(body ?? null)
    if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) return res.status(413).end()
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body)
      } catch {
        return res.status(400).end()
      }
    }

    const result = validateBatch(body)
    if (!result.ok) return res.status(400).end()

    try {
      await insertEvents(result.visit, result.events)
    } catch (err) {
      console.error('track: insert failed:', err?.message)
      return res.status(500).end()
    }
    return res.status(204).end()
  }
}

export default createHandler({ insertEvents: defaultInsertEvents })
