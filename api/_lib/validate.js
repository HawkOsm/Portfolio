export const MAX_BODY_BYTES = 4096

const MAX_EVENTS = 20
const TYPES = new Set(['pageview', 'click', 'section', 'leave'])
const VISIT_RE = /^[A-Za-z0-9-]{8,64}$/
const LIMITS = { path: 200, target: 120, href: 200, deepest: 60 }

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const cut = (s, n) => s.slice(0, n)

function buildExtra(type, e) {
  if (type === 'click') {
    return typeof e.href === 'string' ? { href: cut(e.href, LIMITS.href) } : null
  }
  if (type === 'leave') {
    const extra = {}
    if (Number.isInteger(e.seconds) && e.seconds >= 0 && e.seconds <= 86400) {
      extra.seconds = e.seconds
    }
    if (typeof e.deepest === 'string') extra.deepest = cut(e.deepest, LIMITS.deepest)
    return Object.keys(extra).length ? extra : null
  }
  return null
}

export function validateBatch(body) {
  try {
    if (!isObject(body)) return { ok: false, reason: 'body must be an object' }
    if (typeof body.visit !== 'string' || !VISIT_RE.test(body.visit)) {
      return { ok: false, reason: 'invalid visit id' }
    }
    if (!Array.isArray(body.events) || body.events.length < 1 || body.events.length > MAX_EVENTS) {
      return { ok: false, reason: 'events must contain 1 to 20 items' }
    }
    const events = []
    for (const e of body.events) {
      if (!isObject(e)) return { ok: false, reason: 'event must be an object' }
      if (!TYPES.has(e.type)) return { ok: false, reason: 'unknown event type' }
      if (typeof e.path !== 'string' || !e.path.startsWith('/')) {
        return { ok: false, reason: 'invalid path' }
      }
      events.push({
        type: e.type,
        path: cut(e.path, LIMITS.path),
        target: typeof e.target === 'string' ? cut(e.target, LIMITS.target) : null,
        extra: buildExtra(e.type, e),
      })
    }
    return { ok: true, visit: body.visit, events }
  } catch {
    return { ok: false, reason: 'invalid body' }
  }
}
