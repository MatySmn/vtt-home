import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_TOKENS_AT_ONCE, savePosition } from './positions'

const { put } = vi.hoisted(() => ({ put: vi.fn() }))

vi.mock('~/lib/api', () => ({ api: { put }, campaignPath: (id: string) => `/${id}` }))

const save = (id: string, x = 0) => savePosition('c', id, { x, y: 0 })
/** The tokens of each request. */
const requests = () => put.mock.calls.map(([, body]) => body.tokens.map((token: { id: string }) => token.id))

beforeEach(() => {
  put.mockReset().mockResolvedValue(undefined)
})

describe('positions', () => {
  it('saved at the same moment share a request', async () => {
    await Promise.all([save('a', 10), save('b', 20)])
    expect(put.mock.calls).toEqual([['/c/tokens/positions', { tokens: [{ id: 'a', x: 10, y: 0 }, { id: 'b', x: 20, y: 0 }] }]])
  })

  it('saved later go out on their own', async () => {
    await save('a')
    await save('b')
    expect(requests()).toEqual([['a'], ['b']])
  })

  it('are split when there are more than the server takes', async () => {
    await Promise.all(Array.from({ length: MAX_TOKENS_AT_ONCE + 50 }, (_, index) => save(String(index))))
    expect(requests().map(ids => ids.length)).toEqual([MAX_TOKENS_AT_ONCE, 50])
  })

  it('fail together', async () => {
    put.mockRejectedValue(new Error('offline'))
    const results = await Promise.allSettled([save('a'), save('b')])
    expect(results.map(result => result.status)).toEqual(['rejected', 'rejected'])
  })
})
