import { describe, it, expect } from 'vitest'
import { validateBatch, MAX_BODY_BYTES } from '../../api/_lib/validate.js'

const visit = 'abcd1234-ef56'
const ev = (o = {}) => ({ type: 'pageview', path: '/', ...o })

describe('validateBatch', () => {
  it('exports MAX_BODY_BYTES = 4096', () => {
    expect(MAX_BODY_BYTES).toBe(4096)
  })

  it('accepts a valid batch and returns rows', () => {
    const r = validateBatch({
      visit,
      events: [ev(), ev({ type: 'click', target: 'cta', href: 'https://x.dev' })],
    })
    expect(r.ok).toBe(true)
    expect(r.visit).toBe(visit)
    expect(r.events).toEqual([
      { type: 'pageview', path: '/', target: null, extra: null },
      { type: 'click', path: '/', target: 'cta', extra: { href: 'https://x.dev' } },
    ])
  })

  it('rejects bad visit ids', () => {
    for (const v of ['short', 'a'.repeat(65), 'bad id!!!!', 123, undefined]) {
      expect(validateBatch({ visit: v, events: [ev()] }).ok).toBe(false)
    }
  })

  it('rejects 0 or 21 events', () => {
    expect(validateBatch({ visit, events: [] }).ok).toBe(false)
    expect(validateBatch({ visit, events: Array(21).fill(ev()) }).ok).toBe(false)
    expect(validateBatch({ visit, events: Array(20).fill(ev()) }).ok).toBe(true)
    expect(validateBatch({ visit }).ok).toBe(false)
  })

  it('rejects unknown type and non-object events', () => {
    expect(validateBatch({ visit, events: [ev({ type: 'hover' })] }).ok).toBe(false)
    expect(validateBatch({ visit, events: [null] }).ok).toBe(false)
  })

  it('rejects path not starting with /', () => {
    expect(validateBatch({ visit, events: [ev({ path: 'x' })] }).ok).toBe(false)
    expect(validateBatch({ visit, events: [ev({ path: 5 })] }).ok).toBe(false)
  })

  it('truncates path, target, href, deepest', () => {
    const r = validateBatch({
      visit,
      events: [
        ev({ path: '/' + 'p'.repeat(500), target: 't'.repeat(500) }),
        ev({ type: 'click', href: 'h'.repeat(500) }),
        ev({ type: 'leave', seconds: 5, deepest: 'd'.repeat(500) }),
      ],
    })
    expect(r.events[0].path).toHaveLength(200)
    expect(r.events[0].target).toHaveLength(120)
    expect(r.events[1].extra.href).toHaveLength(200)
    expect(r.events[2].extra.deepest).toHaveLength(60)
  })

  it('keeps only allowed extra keys', () => {
    const r = validateBatch({
      visit,
      events: [
        ev({ type: 'click', href: '/a', seconds: 3, deepest: 'x', evil: 1 }),
        ev({ type: 'leave', seconds: 12, deepest: 'about', href: '/a', evil: 1 }),
        ev({ type: 'pageview', href: '/a', seconds: 1, evil: 1 }),
        ev({ type: 'section', href: '/a', seconds: 1 }),
      ],
    })
    expect(r.events[0].extra).toEqual({ href: '/a' })
    expect(r.events[1].extra).toEqual({ seconds: 12, deepest: 'about' })
    expect(r.events[2].extra).toBeNull()
    expect(r.events[3].extra).toBeNull()
  })

  it('validates seconds as integer 0..86400', () => {
    const sec = (s) => validateBatch({ visit, events: [ev({ type: 'leave', seconds: s })] })
    expect(sec(0).events[0].extra).toEqual({ seconds: 0 })
    expect(sec(86400).events[0].extra).toEqual({ seconds: 86400 })
    for (const bad of [-1, 86401, 1.5, '5', NaN]) {
      expect(sec(bad).events[0].extra).toBeNull()
    }
  })

  it('never throws and rejects non-object bodies', () => {
    for (const b of [null, undefined, 'str', 42, [], [ev()], true]) {
      expect(validateBatch(b)).toMatchObject({ ok: false })
    }
  })
})
