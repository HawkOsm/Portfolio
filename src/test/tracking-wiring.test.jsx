import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SECTION_DWELL_MS, isTrackingEnabled, startTracking, trackPageview } from '../lib/track.js'

const memoryStorage = (initial = {}) => {
  const data = { ...initial }
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v)
    },
  }
}

describe('isTrackingEnabled', () => {
  it('is false in dev', () => {
    expect(isTrackingEnabled({ dev: true, dnt: null, storage: memoryStorage() })).toBe(false)
  })
  it('is false when dnt is 1', () => {
    expect(isTrackingEnabled({ dev: false, dnt: '1', storage: memoryStorage() })).toBe(false)
  })
  it('is false when notrack flag is stored', () => {
    expect(isTrackingEnabled({ dev: false, dnt: null, storage: memoryStorage({ notrack: '1' }) })).toBe(false)
  })
  it('is true otherwise', () => {
    expect(isTrackingEnabled({ dev: false, dnt: null, storage: memoryStorage() })).toBe(true)
    expect(isTrackingEnabled({ dev: false, dnt: '0', storage: memoryStorage() })).toBe(true)
  })
})

describe('tracking wiring', () => {
  let send
  let cleanup
  let observers
  const events = () => send.mock.calls.flatMap(([b]) => b.events)

  beforeEach(() => {
    vi.useFakeTimers()
    send = vi.fn()
    observers = []
    globalThis.IntersectionObserver = class {
      constructor(cb, opts) {
        this.cb = cb
        this.opts = opts
        this.observed = []
        this.disconnected = false
        observers.push(this)
      }
      observe(el) {
        this.observed.push(el)
      }
      unobserve() {}
      disconnect() {
        this.disconnected = true
      }
    }
    window.history.replaceState({}, '', '/')
    document.body.innerHTML = ''
    localStorage.clear()
    sessionStorage.clear()
  })
  afterEach(() => {
    cleanup?.()
    cleanup = undefined
    vi.useRealTimers()
  })

  const start = (opts = {}) => {
    cleanup = startTracking({ dev: false, send, dnt: null, ...opts })
    return cleanup
  }

  it('trackPageview is a no-op before startTracking', () => {
    trackPageview('/x')
    vi.advanceTimersByTime(5000)
    expect(send).not.toHaveBeenCalled()
  })

  it('returns a no-op cleanup and sends nothing when disabled', () => {
    const c = startTracking({ dev: true, send })
    expect(typeof c).toBe('function')
    document.body.innerHTML = '<button>x</button>'
    document.querySelector('button').click()
    trackPageview('/y')
    vi.advanceTimersByTime(5000)
    c()
    expect(send).not.toHaveBeenCalled()
  })

  it('?notrack sets the flag and stays disabled', () => {
    window.history.replaceState({}, '', '/?notrack')
    startTracking({ dev: false, send, dnt: null })
    expect(localStorage.getItem('notrack')).toBe('1')
    vi.advanceTimersByTime(5000)
    expect(send).not.toHaveBeenCalled()
  })

  it('records the initial pageview for the current path and a valid visit id', () => {
    window.history.replaceState({}, '', '/about')
    start()
    vi.advanceTimersByTime(2000)
    expect(send).toHaveBeenCalledTimes(1)
    expect(send.mock.calls[0][0].visit).toMatch(/^[A-Za-z0-9-]{8,64}$/)
    expect(events()).toEqual([{ type: 'pageview', path: '/about' }])
  })

  it('tracks a click on a data-track button', () => {
    document.body.innerHTML = '<button data-track="x">Go</button>'
    start()
    document.querySelector('button').click()
    vi.advanceTimersByTime(2000)
    expect(events()).toContainEqual({ type: 'click', path: '/', target: 'x' })
  })

  it('resolves a nested element to its button', () => {
    document.body.innerHTML = '<button data-track="outer"><span><b id="in">hi</b></span></button>'
    start()
    document.getElementById('in').click()
    vi.advanceTimersByTime(2000)
    expect(events().filter((e) => e.type === 'click')).toEqual([
      { type: 'click', path: '/', target: 'outer' },
    ])
  })

  it('ignores clicks that match nothing trackable', () => {
    document.body.innerHTML = '<div id="d">nope</div>'
    start()
    document.getElementById('d').click()
    vi.advanceTimersByTime(2000)
    expect(events().filter((e) => e.type === 'click')).toHaveLength(0)
  })

  it('still tracks a click when a parent listener stops propagation', () => {
    document.body.innerHTML = '<div id="modal"><button data-track="inside">x</button></div>'
    document.getElementById('modal').addEventListener('click', (e) => e.stopPropagation())
    start()
    document.querySelector('button').click()
    vi.advanceTimersByTime(2000)
    expect(events()).toContainEqual({ type: 'click', path: '/', target: 'inside' })
  })

  it('sends a section event when a seen section is observed, once', () => {
    document.body.innerHTML =
      '<section data-section="a"></section><section data-section="b"></section>'
    start()
    const obs = observers[observers.length - 1]
    const th = obs.opts.threshold
    expect(th[0]).toBe(0)
    expect(th[1]).toBeLessThanOrEqual(0.02)
    expect(th[th.length - 1]).toBe(1)
    for (let i = 1; i < th.length; i++) expect(th[i]).toBeGreaterThan(th[i - 1])
    expect(obs.observed).toHaveLength(2)
    const [a, b] = obs.observed
    obs.cb([
      { target: a, intersectionRatio: 0.2, rootBounds: null },
      { target: b, intersectionRatio: 0.8, rootBounds: null },
      { target: b, intersectionRatio: 0.9, rootBounds: null },
    ])
    vi.advanceTimersByTime(SECTION_DWELL_MS)
    vi.advanceTimersByTime(2000)
    expect(events().filter((e) => e.type === 'section')).toEqual([
      { type: 'section', path: '/', target: 'b' },
    ])
  })

  it('reports a very tall section once half a viewport of it is visible', () => {
    document.body.innerHTML = '<section data-section="tall"></section>'
    start()
    const obs = observers[observers.length - 1]
    obs.cb([
      {
        target: obs.observed[0],
        intersectionRatio: 0.04,
        rootBounds: { height: 1000 },
        intersectionRect: { height: 600 },
      },
    ])
    vi.advanceTimersByTime(SECTION_DWELL_MS)
    vi.advanceTimersByTime(2000)
    expect(events()).toContainEqual({ type: 'section', path: '/', target: 'tall' })
  })

  describe('section dwell', () => {
    const seenEntry = (target) => ({ target, intersectionRatio: 0.9, rootBounds: null })
    const unseenEntry = (target) => ({ target, intersectionRatio: 0.1, rootBounds: null })
    const sections = () => events().filter((e) => e.type === 'section')
    const setup = () => {
      document.body.innerHTML = '<section data-section="a"></section>'
      start()
      const obs = observers[observers.length - 1]
      return { obs, a: obs.observed[0] }
    }

    it('sends the section after it has been seen for the dwell time', () => {
      const { obs, a } = setup()
      obs.cb([seenEntry(a)])
      vi.advanceTimersByTime(SECTION_DWELL_MS - 1)
      expect(sections()).toHaveLength(0)
      expect(send).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)
      vi.advanceTimersByTime(2000)
      expect(sections()).toEqual([{ type: 'section', path: '/', target: 'a' }])
    })

    it('sends nothing when the section is unseen before the dwell time', () => {
      const { obs, a } = setup()
      obs.cb([seenEntry(a)])
      vi.advanceTimersByTime(300)
      obs.cb([unseenEntry(a)])
      vi.advanceTimersByTime(SECTION_DWELL_MS + 2000)
      expect(sections()).toHaveLength(0)
    })

    it('sends one event when seen, unseen, then seen again and held', () => {
      const { obs, a } = setup()
      obs.cb([seenEntry(a)])
      vi.advanceTimersByTime(300)
      obs.cb([unseenEntry(a)])
      obs.cb([seenEntry(a)])
      vi.advanceTimersByTime(SECTION_DWELL_MS)
      vi.advanceTimersByTime(2000)
      expect(sections()).toEqual([{ type: 'section', path: '/', target: 'a' }])
    })

    it('a route change clears a pending timer', () => {
      const { obs, a } = setup()
      obs.cb([seenEntry(a)])
      vi.advanceTimersByTime(300)
      trackPageview('/about')
      vi.advanceTimersByTime(SECTION_DWELL_MS + 2000)
      expect(sections()).toHaveLength(0)
    })
  })

  it('a new route sends leave for the old path then pageview for the new one', () => {
    document.body.innerHTML = '<section data-section="a"></section>'
    start()
    const first = observers[observers.length - 1]
    trackPageview('/about')
    expect(first.disconnected).toBe(true)
    vi.advanceTimersByTime(2000)
    expect(events().map((e) => [e.type, e.path])).toEqual([
      ['pageview', '/'],
      ['leave', '/'],
      ['pageview', '/about'],
    ])
  })

  it('ignores trackPageview for the current path', () => {
    start()
    trackPageview('/')
    vi.advanceTimersByTime(2000)
    expect(events()).toEqual([{ type: 'pageview', path: '/' }])
  })

  it('pagehide and hidden visibilitychange send one leave and flush', () => {
    start()
    window.dispatchEvent(new Event('pagehide'))
    expect(send).toHaveBeenCalledTimes(1)
    expect(events().filter((e) => e.type === 'leave')).toHaveLength(1)
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    delete document.visibilityState
    expect(events().filter((e) => e.type === 'leave')).toHaveLength(1)
  })

  const setVisibility = (v) => {
    Object.defineProperty(document, 'visibilityState', { value: v, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  }

  it('hide -> show -> hide produces two leave events', () => {
    start()
    setVisibility('hidden')
    setVisibility('visible')
    setVisibility('hidden')
    delete document.visibilityState
    expect(events().filter((e) => e.type === 'leave')).toHaveLength(2)
  })

  it('hidden followed by pagehide produces exactly one leave', () => {
    start()
    setVisibility('hidden')
    window.dispatchEvent(new Event('pagehide'))
    delete document.visibilityState
    expect(events().filter((e) => e.type === 'leave')).toHaveLength(1)
  })

  it('a persisted pageshow re-arms leave', () => {
    start()
    window.dispatchEvent(new Event('pagehide'))
    const ev = new Event('pageshow')
    ev.persisted = true
    window.dispatchEvent(ev)
    window.dispatchEvent(new Event('pagehide'))
    expect(events().filter((e) => e.type === 'leave')).toHaveLength(2)
  })

  it('cleanup removes the visibility and pageshow listeners', () => {
    const c = start()
    c()
    cleanup = undefined
    setVisibility('hidden')
    window.dispatchEvent(new Event('pagehide'))
    delete document.visibilityState
    vi.advanceTimersByTime(5000)
    expect(events().filter((e) => e.type === 'leave')).toHaveLength(0)
  })

  it('cleanup removes the click listener', () => {
    document.body.innerHTML = '<button>x</button>'
    const c = start()
    c()
    cleanup = undefined
    document.querySelector('button').click()
    vi.advanceTimersByTime(5000)
    expect(events().filter((e) => e.type === 'click')).toHaveLength(0)
  })
})
