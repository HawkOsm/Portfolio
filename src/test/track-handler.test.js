import { describe, it, expect, vi } from 'vitest'
import { createHandler } from '../../api/track.js'

const visit = 'abcd1234-ef56'
const good = { visit, events: [{ type: 'pageview', path: '/' }] }

const makeReq = (o = {}) => ({
  method: 'POST',
  headers: { origin: 'https://site.dev', host: 'site.dev' },
  body: good,
  ...o,
})

const makeRes = () => {
  const res = { statusCode: null, body: undefined, headers: {} }
  res.status = (c) => { res.statusCode = c; return res }
  res.setHeader = (k, v) => { res.headers[k] = v; return res }
  res.end = (b) => { res.body = b; return res }
  res.json = (b) => { res.body = b; return res }
  res.send = (b) => { res.body = b; return res }
  return res
}

const run = async (req, insertEvents = vi.fn().mockResolvedValue()) => {
  const res = makeRes()
  await createHandler({ insertEvents })(req, res)
  return { res, insertEvents }
}

describe('track handler', () => {
  it('204 and one insert for a valid same-origin POST', async () => {
    const { res, insertEvents } = await run(makeReq())
    expect(res.statusCode).toBe(204)
    expect(insertEvents).toHaveBeenCalledTimes(1)
    expect(insertEvents).toHaveBeenCalledWith(visit, [
      { type: 'pageview', path: '/', target: null, extra: null },
    ])
  })

  it('405 for non-POST', async () => {
    const { res, insertEvents } = await run(makeReq({ method: 'GET' }))
    expect(res.statusCode).toBe(405)
    expect(insertEvents).not.toHaveBeenCalled()
  })

  it('403 for a different origin host', async () => {
    const { res, insertEvents } = await run(
      makeReq({ headers: { origin: 'https://evil.com', host: 'site.dev' } }),
    )
    expect(res.statusCode).toBe(403)
    expect(insertEvents).not.toHaveBeenCalled()
  })

  it('403 for a missing origin', async () => {
    const { res } = await run(makeReq({ headers: { host: 'site.dev' } }))
    expect(res.statusCode).toBe(403)
  })

  it('413 for a body over 4096 bytes', async () => {
    const big = JSON.stringify({ visit, events: [{ type: 'pageview', path: '/' + 'a'.repeat(5000) }] })
    const { res } = await run(makeReq({ body: big }))
    expect(res.statusCode).toBe(413)
    const { res: res2 } = await run(makeReq({ body: JSON.parse(big) }))
    expect(res2.statusCode).toBe(413)
  })

  it('204 for a text/plain string body with valid JSON', async () => {
    const { res, insertEvents } = await run(makeReq({ body: JSON.stringify(good) }))
    expect(res.statusCode).toBe(204)
    expect(insertEvents).toHaveBeenCalledTimes(1)
  })

  it('400 for malformed JSON string', async () => {
    const { res } = await run(makeReq({ body: '{nope' }))
    expect(res.statusCode).toBe(400)
  })

  it('400 for validation failure', async () => {
    const { res, insertEvents } = await run(makeReq({ body: { visit: 'x', events: [] } }))
    expect(res.statusCode).toBe(400)
    expect(insertEvents).not.toHaveBeenCalled()
  })

  it('500 with no detail when insertEvents rejects', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { res } = await run(makeReq(), vi.fn().mockRejectedValue(new Error('secret db detail')))
    expect(res.statusCode).toBe(500)
    expect(JSON.stringify(res.body ?? '')).not.toContain('secret')
    spy.mockRestore()
  })
})
