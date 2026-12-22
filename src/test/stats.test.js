import { describe, it, expect } from 'vitest'
import { resolve } from 'node:path'
import process from 'node:process'
import { computeStats, findKnownSections } from '../../scripts/stats-lib.mjs'

let nextId = 1
const row = (visit, type, o = {}) => ({
  id: nextId++,
  ts: new Date(2026, 0, 1, 0, 0, nextId).toISOString(),
  visit,
  type,
  path: '/',
  target: null,
  extra: null,
  ...o,
})
const pv = (v, path = '/') => row(v, 'pageview', { path })
const click = (v, target, path = '/') => row(v, 'click', { target, path, extra: { href: 'x' } })
const section = (v, name, path = '/') => row(v, 'section', { target: name, path })
const leave = (v, deepest, path = '/') =>
  row(v, 'leave', { path, extra: deepest ? { seconds: 5, deepest } : { seconds: 5 } })

describe('computeStats', () => {
  it('returns zeros for empty rows and lists every known section', () => {
    const s = computeStats([], ['home-hero', 'about-intro'])
    expect(s.visits).toBe(0)
    expect(s.topClicks).toEqual([])
    expect(s.exits).toEqual([])
    expect(s.bounce).toEqual({ bounces: 0, visits: 0, rate: 0 })
    expect(s.sectionReach).toEqual([
      { name: 'about-intro', visits: 0, share: 0 },
      { name: 'home-hero', visits: 0, share: 0 },
    ])
    expect(JSON.stringify(s)).not.toMatch(/NaN/)
  })

  it('lists known sections with zero views alongside seen ones', () => {
    const rows = [pv('a'), section('a', 'home-hero')]
    const s = computeStats(rows, ['home-hero', 'home-cta'])
    expect(s.sectionReach).toEqual([
      { name: 'home-cta', visits: 0, share: 0 },
      { name: 'home-hero', visits: 1, share: 1 },
    ])
  })

  it('includes section names found in rows but not in the known list', () => {
    const s = computeStats([pv('a'), section('a', 'home-old')], [])
    expect(s.sectionReach.map((r) => r.name)).toEqual(['home-old'])
  })

  it('classifies bounces: one pageview, no click, at most one section', () => {
    const rows = [
      pv('b1'),
      section('b1', 'home-hero'),
      section('b1', 'home-hero'),
      pv('c1'),
      click('c1', 'GitHub'),
      pv('m1'),
      pv('m1', '/about'),
      pv('s1'),
      section('s1', 'home-hero'),
      section('s1', 'home-work'),
      pv('z1'),
    ]
    const s = computeStats(rows, [])
    expect(s.visits).toBe(5)
    expect(s.bounce.visits).toBe(5)
    expect(s.bounce.bounces).toBe(2) // b1, z1
    expect(s.bounce.rate).toBeCloseTo(0.4)
  })

  it('sorts topClicks by count desc, ties by target asc, with distinct visits', () => {
    const rows = [
      pv('a'),
      click('a', 'B'),
      click('a', 'B'),
      click('a', 'A'),
      pv('b'),
      click('b', 'B'),
      click('b', 'C'),
    ]
    expect(computeStats(rows, []).topClicks).toEqual([
      { target: 'B', count: 3, visits: 2 },
      { target: 'A', count: 1, visits: 1 },
      { target: 'C', count: 1, visits: 1 },
    ])
  })

  it('exits use the LAST leave per visit and skip missing deepest', () => {
    const rows = [
      pv('a'),
      leave('a', 'home-hero'),
      leave('a', 'home-work'),
      pv('b'),
      leave('b', 'home-work'),
      pv('c'),
      leave('c', 'home-cta'),
      leave('c', null),
    ]
    expect(computeStats(rows, []).exits).toEqual([{ name: 'home-work', count: 2 }])
  })

  it('falls back to ts when ids tie or are missing', () => {
    const rows = [
      { id: 1, ts: '2026-01-01T00:00:02Z', visit: 'a', type: 'leave', path: '/', target: null, extra: { deepest: 'late' } },
      { id: 1, ts: '2026-01-01T00:00:01Z', visit: 'a', type: 'leave', path: '/', target: null, extra: { deepest: 'early' } },
      { id: 2, ts: new Date('2026-01-01T00:00:00Z'), visit: 'b', type: 'pageview', path: '/', target: null, extra: null },
    ]
    expect(computeStats(rows, []).exits).toEqual([{ name: 'late', count: 1 }])
  })

  it('uses the section page pageviews as share denominator', () => {
    const rows = [
      pv('a'),
      pv('b'),
      pv('b', '/about'),
      pv('c', '/about'),
      pv('d', '/about'),
      section('a', 'home-hero'),
      section('b', 'about-intro', '/about'),
      section('c', 'about-intro', '/about'),
      section('c', 'about-skills', '/about'),
    ]
    const s = computeStats(rows, ['home-hero', 'about-intro', 'about-skills', 'projects-list'])
    const by = Object.fromEntries(s.sectionReach.map((r) => [r.name, r]))
    expect(by['home-hero']).toEqual({ name: 'home-hero', visits: 1, share: 0.5 })
    expect(by['about-intro'].share).toBeCloseTo(2 / 3)
    expect(by['about-skills'].share).toBeCloseTo(1 / 3)
    expect(by['projects-list']).toEqual({ name: 'projects-list', visits: 0, share: 0 })
    expect(s.sectionReach.map((r) => r.name)).toEqual([
      'projects-list',
      'about-skills',
      'home-hero',
      'about-intro',
    ])
  })
})

describe('section reach clamp', () => {
  it('caps share at 1 when section visits exceed page visits', () => {
    const rows = [
      pv('a', '/about'),
      section('a', 'about-intro', '/about'),
      section('b', 'about-intro', '/about'),
    ]
    const s = computeStats(rows, ['about-intro'])
    expect(s.sectionReach[0]).toEqual({ name: 'about-intro', visits: 2, share: 1 })
  })
})

describe('findKnownSections', () => {
  it('finds the 13 real section names, excluding test files', () => {
    const src = resolve(process.cwd(), 'src')
    expect(findKnownSections(src)).toEqual(
      [
        'about-certificates',
        'about-cta',
        'about-education',
        'about-experience',
        'about-intro',
        'about-skills',
        'contact-main',
        'home-cta',
        'home-education',
        'home-hero',
        'home-log',
        'home-work',
        'projects-list',
      ],
    )
  })
})
