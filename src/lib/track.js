const ENDPOINT = '/api/track'
const CHUNK = 20
const LABEL_MAX = 60
const MAX_BYTES = 3500
const HREF_MAX = 200
export const SECTION_DWELL_MS = 700

const byteLength = (str) => new TextEncoder().encode(str).length

export function labelFor(el) {
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim().slice(0, LABEL_MAX)
  const href = (el.getAttribute?.('href') || '').slice(0, HREF_MAX)
  const target =
    clean(el.getAttribute?.('data-track')) ||
    clean(el.getAttribute?.('aria-label')) ||
    clean(el.getAttribute?.('title')) ||
    clean(el.textContent) ||
    clean(href) ||
    (el.tagName || '').toLowerCase()
  return href ? { target, href } : { target }
}

export function isSeen(entry) {
  if (entry.intersectionRatio >= 0.5) return true
  const root = entry.rootBounds
  if (!root) return false
  return entry.intersectionRect.height >= 0.5 * root.height
}

export function sendBatch(payload) {
  try {
    const body = JSON.stringify(payload)
    try {
      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.sendBeacon === 'function' &&
        navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'application/json' }))
      ) {
        return
      }
    } catch {
      // fall through to fetch
    }
    const result = fetch(ENDPOINT, {
      method: 'POST',
      body,
      headers: { 'content-type': 'application/json' },
      keepalive: true,
    })
    result?.catch?.(() => {})
  } catch {
    // tracking must never break the page
  }
}

export function createTracker({ send, visit, now = () => Date.now(), flushMs = 2000 }) {
  let queue = []
  let timer = null
  let seen = new Map()
  let startedAt = now()
  let left = false
  const baseSize = byteLength(JSON.stringify({ visit, events: [] }))

  function flush() {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
    if (!queue.length) return
    const events = queue
    queue = []
    try {
      let batch = []
      let size = 0
      for (const event of events) {
        const eventSize = byteLength(JSON.stringify(event)) + 1
        if (batch.length && (batch.length >= CHUNK || size + eventSize > MAX_BYTES)) {
          send({ visit, events: batch })
          batch = []
          size = baseSize
        }
        if (!batch.length) size = baseSize
        batch.push(event)
        size += eventSize
      }
      if (batch.length) send({ visit, events: batch })
    } catch {
      // tracking must never break the page
    }
  }

  function push(event) {
    queue.push(event)
    if (timer === null) timer = setTimeout(flush, flushMs)
  }

  return {
    pageview(path) {
      seen = new Map()
      startedAt = now()
      left = false
      push({ type: 'pageview', path })
    },
    click(path, el) {
      const { target, href } = labelFor(el)
      const event = { type: 'click', path, target }
      if (href) event.extra = { href }
      push(event)
    },
    section(path, name, index) {
      if (seen.has(name)) return
      seen.set(name, index)
      push({ type: 'section', path, target: name })
    },
    leave(path) {
      if (left) return
      left = true
      const seconds = Math.min(86400, Math.max(0, Math.round((now() - startedAt) / 1000)))
      const extra = { seconds }
      let best = -Infinity
      for (const [name, index] of seen) {
        if (index > best) {
          best = index
          extra.deepest = name
        }
      }
      push({ type: 'leave', path, extra })
    },
    rearm() {
      left = false
    },
    flush,
  }
}

// Fine-grained so very tall sections still fire once half a viewport of them is visible.
const THRESHOLDS = Array.from({ length: 51 }, (_, i) => i / 50)
const VISIT_KEY = 'visit'
const OPT_OUT_KEY = 'notrack'
const VISIT_RE = /^[A-Za-z0-9-]{8,64}$/

export function isTrackingEnabled({ dev, dnt, storage }) {
  if (dev) return false
  if (dnt === '1') return false
  try {
    if (storage?.getItem(OPT_OUT_KEY) === '1') return false
  } catch {
    // storage unavailable: treat as not opted out
  }
  return true
}

function newVisitId() {
  try {
    const id = globalThis.crypto?.randomUUID?.()
    if (id && VISIT_RE.test(id)) return id
  } catch {
    // fall through
  }
  return `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`
}

function visitId() {
  try {
    const existing = sessionStorage.getItem(VISIT_KEY)
    if (existing && VISIT_RE.test(existing)) return existing
    const id = newVisitId()
    sessionStorage.setItem(VISIT_KEY, id)
    return id
  } catch {
    return newVisitId()
  }
}

let active = null

export function trackPageview(path) {
  active?.pageview(path)
}

const noop = () => {}

export function startTracking({
  dev = import.meta.env.DEV,
  send = sendBatch,
  storage = typeof localStorage === 'undefined' ? undefined : localStorage,
  dnt = typeof navigator === 'undefined' ? undefined : navigator.doNotTrack,
} = {}) {
  try {
    if (new URLSearchParams(window.location.search).has('notrack')) {
      storage?.setItem(OPT_OUT_KEY, '1')
    }
  } catch {
    // ignore
  }
  if (!isTrackingEnabled({ dev, dnt, storage })) return noop
  if (active) active.stop()

  const tracker = createTracker({ send, visit: visitId() })
  let currentPath = null
  let observer = null
  const dwell = new Map()

  const clearDwell = () => {
    for (const t of dwell.values()) clearTimeout(t)
    dwell.clear()
  }

  const observeSections = (path) => {
    observer?.disconnect()
    observer = null
    clearDwell()
    if (typeof IntersectionObserver === 'undefined') return
    const sections = document.querySelectorAll('[data-section]')
    if (!sections.length) return
    const indexOf = new Map([...sections].map((el, i) => [el, i]))
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const name = entry.target.getAttribute('data-section')
          if (!isSeen(entry)) {
            clearTimeout(dwell.get(name))
            dwell.delete(name)
            continue
          }
          // Only count a section the visitor stayed on, not one scrolled past.
          if (dwell.has(name)) continue
          const index = indexOf.get(entry.target) ?? 0
          dwell.set(
            name,
            setTimeout(() => tracker.section(path, name, index), SECTION_DWELL_MS),
          )
        }
      },
      { threshold: THRESHOLDS },
    )
    sections.forEach((el) => observer.observe(el))
  }

  const pageview = (path) => {
    if (path === currentPath) return
    if (currentPath !== null) tracker.leave(currentPath)
    currentPath = path
    tracker.pageview(path)
    observeSections(path)
  }

  const onClick = (event) => {
    try {
      const el = event.target?.closest?.('a, button, [data-track]')
      if (el && currentPath !== null) tracker.click(currentPath, el)
    } catch {
      // tracking must never break the page
    }
  }

  const onLeave = () => {
    if (currentPath !== null) tracker.leave(currentPath)
    tracker.flush()
  }
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') onLeave()
    else if (document.visibilityState === 'visible' && currentPath !== null) tracker.rearm()
  }
  const onPageShow = (event) => {
    if (event.persisted && currentPath !== null) tracker.rearm()
  }

  document.addEventListener('click', onClick, true)
  window.addEventListener('pagehide', onLeave)
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pageshow', onPageShow)

  const stop = () => {
    document.removeEventListener('click', onClick, true)
    window.removeEventListener('pagehide', onLeave)
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('pageshow', onPageShow)
    observer?.disconnect()
    observer = null
    clearDwell()
    if (active === api) active = null
  }
  const api = { pageview, stop }
  active = api

  pageview(window.location.pathname)
  return stop
}
