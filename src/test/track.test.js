import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTracker, isSeen, labelFor, sendBatch } from '../lib/track.js'

const el = (html) => {
  const wrap = document.createElement('div')
  wrap.innerHTML = html
  return wrap.firstElementChild
}

describe('createTracker', () => {
  let send
  let t
  let clock
  beforeEach(() => {
    vi.useFakeTimers()
    send = vi.fn()
    clock = 1000000
    t = createTracker({ send, visit: 'visit-1234', now: () => clock })
  })
  afterEach(() => vi.useRealTimers())

  it('queues events and flushes after the default 2000ms', () => {
    t.pageview('/')
    vi.advanceTimersByTime(1999)
    expect(send).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(send).toHaveBeenCalledTimes(1)
    expect(send.mock.calls[0][0]).toEqual({
      visit: 'visit-1234',
      events: [{ type: 'pageview', path: '/' }],
    })
  })

  it('honours a custom flushMs', () => {
    const s = vi.fn()
    createTracker({ send: s, visit: 'visit-1234', flushMs: 500 }).pageview('/')
    vi.advanceTimersByTime(500)
    expect(s).toHaveBeenCalledTimes(1)
  })

  it('flush() sends immediately and clears the timer', () => {
    t.pageview('/')
    t.flush()
    expect(send).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(5000)
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('sends nothing for an empty queue', () => {
    t.flush()
    vi.advanceTimersByTime(5000)
    expect(send).not.toHaveBeenCalled()
  })

  it('sends chunks of at most 20 events', () => {
    for (let i = 0; i < 45; i++) t.click('/', el('<button>b</button>'))
    t.flush()
    expect(send.mock.calls.map((c) => c[0].events.length)).toEqual([20, 20, 5])
  })

  it('click uses labelFor and includes href only when present', () => {
    t.click('/', el('<a href="/x" aria-label="GitHub">i</a>'))
    t.click('/', el('<button>Go</button>'))
    t.flush()
    expect(send.mock.calls[0][0].events).toEqual([
      { type: 'click', path: '/', target: 'GitHub', extra: { href: '/x' } },
      { type: 'click', path: '/', target: 'Go' },
    ])
  })

  it('sends a section once per name per pageview', () => {
    t.pageview('/')
    t.section('/', 'about', 1)
    t.section('/', 'about', 1)
    t.flush()
    const types = send.mock.calls[0][0].events.map((e) => e.type)
    expect(types).toEqual(['pageview', 'section'])
  })

  it('a new pageview resets seen sections', () => {
    t.pageview('/')
    t.section('/', 'about', 1)
    t.pageview('/')
    t.section('/', 'about', 1)
    t.flush()
    const types = send.mock.calls[0][0].events.map((e) => e.type)
    expect(types).toEqual(['pageview', 'section', 'pageview', 'section'])
  })

  it('leave sends seconds and deepest section by highest index', () => {
    t.pageview('/')
    t.section('/', 'hero', 0)
    t.section('/', 'projects', 3)
    t.section('/', 'about', 1)
    clock += 12400
    t.leave('/')
    t.flush()
    const events = send.mock.calls[0][0].events
    expect(events[events.length - 1]).toEqual({
      type: 'leave',
      path: '/',
      extra: { seconds: 12, deepest: 'projects' },
    })
  })

  it('leave omits deepest when no section was seen', () => {
    t.pageview('/')
    clock += 3000
    t.leave('/')
    t.flush()
    const ev = send.mock.calls[0][0].events[1]
    expect(ev.extra).toEqual({ seconds: 3 })
  })

  it('leave called twice sends one event', () => {
    t.pageview('/')
    t.leave('/')
    t.leave('/')
    t.flush()
    const leaves = send.mock.calls[0][0].events.filter((e) => e.type === 'leave')
    expect(leaves).toHaveLength(1)
  })

  it('a new pageview re-arms leave', () => {
    t.pageview('/')
    t.leave('/')
    t.pageview('/b')
    t.leave('/b')
    t.flush()
    const leaves = send.mock.calls[0][0].events.filter((e) => e.type === 'leave')
    expect(leaves.map((e) => e.path)).toEqual(['/', '/b'])
  })

  it('cuts a very long href to 200 characters', () => {
    t.click('/', el(`<a href="/${'h'.repeat(5000)}">link</a>`))
    t.flush()
    const click = send.mock.calls[0][0].events.find((e) => e.type === 'click')
    expect(click.extra.href.length).toBe(200)
  })

  it('chunks by serialized size so every batch stays <= 3500 bytes and <= 20 events', () => {
    for (let i = 0; i < 15; i++) {
      t.click('/', el(`<button data-track="${'x'.repeat(60)}">b</button>`))
      t.section('/', 'n'.repeat(50) + i, i)
    }
    t.flush()
    expect(send.mock.calls.length).toBeGreaterThan(1)
    let total = 0
    for (const [batch] of send.mock.calls) {
      expect(new TextEncoder().encode(JSON.stringify(batch)).length).toBeLessThanOrEqual(3500)
      expect(batch.events.length).toBeLessThanOrEqual(20)
      total += batch.events.length
    }
    expect(total).toBe(30)
  })

  it('sends a single oversized event alone', () => {
    t.pageview('/' + 'a'.repeat(4000))
    t.pageview('/b')
    t.flush()
    expect(send).toHaveBeenCalledTimes(2)
    expect(send.mock.calls[0][0].events).toHaveLength(1)
    expect(send.mock.calls[1][0].events).toHaveLength(1)
  })

  it('never throws when send throws', () => {
    const bad = vi.fn(() => {
      throw new Error('boom')
    })
    const tt = createTracker({ send: bad, visit: 'visit-1234' })
    tt.pageview('/')
    expect(() => tt.flush()).not.toThrow()
    expect(bad).toHaveBeenCalled()
  })
})

describe('labelFor', () => {
  it('data-track wins', () => {
    const a = el('<a href="/x" data-track="cta" aria-label="A" title="T">Text</a>')
    expect(labelFor(a)).toEqual({ target: 'cta', href: '/x' })
  })
  it('icon-only link uses aria-label, then title, then href', () => {
    expect(labelFor(el('<a href="/x" aria-label="GitHub" title="T"><svg></svg></a>')).target).toBe('GitHub')
    expect(labelFor(el('<a href="/x" title="Profile"><svg></svg></a>')).target).toBe('Profile')
    expect(labelFor(el('<a href="https://e.com/p"><svg></svg></a>')).target).toBe('https://e.com/p')
  })
  it('uses trimmed, whitespace-collapsed text', () => {
    expect(labelFor(el('<button>  Hello \n   world </button>'))).toEqual({ target: 'Hello world' })
  })
  it('cuts to 60 chars', () => {
    expect(labelFor(el(`<button>${'a'.repeat(200)}</button>`)).target).toHaveLength(60)
  })
  it('falls back to lowercase tag name', () => {
    expect(labelFor(el('<BUTTON></BUTTON>'))).toEqual({ target: 'button' })
  })
})

describe('isSeen', () => {
  const rb = { height: 1000 }
  it('true at ratio 0.5', () => {
    expect(isSeen({ intersectionRatio: 0.5, intersectionRect: { height: 10 }, rootBounds: rb })).toBe(true)
  })
  it('true for a tall section: ratio 0.2 covering 60% of viewport', () => {
    expect(isSeen({ intersectionRatio: 0.2, intersectionRect: { height: 600 }, rootBounds: rb })).toBe(true)
  })
  it('false for ratio 0.2 covering 30%', () => {
    expect(isSeen({ intersectionRatio: 0.2, intersectionRect: { height: 300 }, rootBounds: rb })).toBe(false)
  })
  it('null rootBounds does not throw and relies on ratio', () => {
    expect(isSeen({ intersectionRatio: 0.2, intersectionRect: { height: 600 }, rootBounds: null })).toBe(false)
  })
})

describe('sendBatch', () => {
  const payload = { visit: 'visit-1234', events: [] }
  afterEach(() => {
    vi.unstubAllGlobals()
    delete navigator.sendBeacon
  })

  it('uses sendBeacon when it succeeds', () => {
    const beacon = vi.fn(() => true)
    const f = vi.fn()
    navigator.sendBeacon = beacon
    vi.stubGlobal('fetch', f)
    sendBatch(payload)
    expect(beacon).toHaveBeenCalledWith('/api/track', expect.any(Blob))
    expect(f).not.toHaveBeenCalled()
  })

  it('falls back to fetch when sendBeacon is missing', () => {
    const f = vi.fn(() => Promise.resolve())
    vi.stubGlobal('fetch', f)
    sendBatch(payload)
    expect(f).toHaveBeenCalledWith('/api/track', {
      method: 'POST',
      body: JSON.stringify(payload),
      headers: { 'content-type': 'application/json' },
      keepalive: true,
    })
  })

  it('falls back to fetch when sendBeacon returns false', () => {
    navigator.sendBeacon = vi.fn(() => false)
    const f = vi.fn(() => Promise.resolve())
    vi.stubGlobal('fetch', f)
    sendBatch(payload)
    expect(f).toHaveBeenCalledTimes(1)
  })

  it('does not throw when both throw', () => {
    navigator.sendBeacon = vi.fn(() => { throw new Error('x') })
    vi.stubGlobal('fetch', vi.fn(() => { throw new Error('y') }))
    expect(() => sendBatch(payload)).not.toThrow()
  })

  it('swallows a rejected fetch promise', async () => {
    const rejected = vi.fn(() => Promise.reject(new Error('net')))
    vi.stubGlobal('fetch', rejected)
    expect(() => sendBatch(payload)).not.toThrow()
    await Promise.resolve()
    await Promise.resolve()
  })
})
