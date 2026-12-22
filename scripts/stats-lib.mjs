import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const SECTION_RE = /data-section="([^"]+)"/g

export function findKnownSections(srcDir) {
  const found = new Set()
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        if (entry.name !== 'test') walk(full)
      } else if (entry.isFile() && entry.name.endsWith('.jsx')) {
        for (const m of readFileSync(full, 'utf8').matchAll(SECTION_RE)) found.add(m[1])
      }
    }
  }
  walk(srcDir)
  return [...found].sort()
}

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0)
const time = (ts) => (ts instanceof Date ? ts.getTime() : Date.parse(ts)) || 0

// Newer-than test: higher id wins; equal or unusable ids fall back to ts.
function isLater(a, b) {
  const ia = Number(a.id)
  const ib = Number(b.id)
  if (Number.isFinite(ia) && Number.isFinite(ib) && ia !== ib) return ia > ib
  return time(a.ts) > time(b.ts)
}

function sectionPage(name) {
  const prefix = name.split('-')[0]
  return prefix === 'home' ? '/' : `/${prefix}`
}

function addTo(map, key, value) {
  let set = map.get(key)
  if (!set) map.set(key, (set = new Set()))
  set.add(value)
}

export function computeStats(rows, knownSections = []) {
  const pageviewVisits = new Set()
  const pageviewsByPage = new Map() // path -> Set(visit)
  const pageviewCount = new Map() // visit -> count
  const clickCount = new Map() // visit -> count
  const sectionsByVisit = new Map() // visit -> Set(name)
  const visitsBySection = new Map() // name -> Set(visit)
  const clicks = new Map() // target -> { count, visits:Set }
  const lastLeave = new Map() // visit -> row

  for (const r of rows) {
    if (r.type === 'pageview') {
      pageviewVisits.add(r.visit)
      addTo(pageviewsByPage, r.path, r.visit)
      pageviewCount.set(r.visit, (pageviewCount.get(r.visit) || 0) + 1)
    } else if (r.type === 'click') {
      clickCount.set(r.visit, (clickCount.get(r.visit) || 0) + 1)
      const key = r.target ?? ''
      let c = clicks.get(key)
      if (!c) clicks.set(key, (c = { count: 0, visits: new Set() }))
      c.count++
      c.visits.add(r.visit)
    } else if (r.type === 'section' && r.target) {
      addTo(sectionsByVisit, r.visit, r.target)
      addTo(visitsBySection, r.target, r.visit)
    } else if (r.type === 'leave') {
      const prev = lastLeave.get(r.visit)
      if (!prev || isLater(r, prev)) lastLeave.set(r.visit, r)
    }
  }

  const topClicks = [...clicks]
    .map(([target, c]) => ({ target, count: c.count, visits: c.visits.size }))
    .sort((a, b) => b.count - a.count || cmp(a.target, b.target))

  const names = new Set([...knownSections, ...visitsBySection.keys()])
  const sectionReach = [...names]
    .map((name) => {
      const visits = visitsBySection.get(name)?.size ?? 0
      const denom = pageviewsByPage.get(sectionPage(name))?.size ?? 0
      return { name, visits, share: denom === 0 ? 0 : Math.min(1, visits / denom) }
    })
    .sort((a, b) => a.visits - b.visits || cmp(a.name, b.name))

  let bounces = 0
  for (const visit of pageviewVisits) {
    if (
      pageviewCount.get(visit) === 1 &&
      !clickCount.get(visit) &&
      (sectionsByVisit.get(visit)?.size ?? 0) <= 1
    ) {
      bounces++
    }
  }
  const visits = pageviewVisits.size
  const bounce = { bounces, visits, rate: visits === 0 ? 0 : bounces / visits }

  const exitCount = new Map()
  for (const r of lastLeave.values()) {
    const name = r.extra?.deepest
    if (typeof name === 'string' && name) exitCount.set(name, (exitCount.get(name) || 0) + 1)
  }
  const exits = [...exitCount]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || cmp(a.name, b.name))

  return { visits, topClicks, sectionReach, bounce, exits }
}
