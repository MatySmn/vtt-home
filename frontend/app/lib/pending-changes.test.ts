import { beforeEach, describe, expect, it, vi } from 'vitest'
import { applyEvent } from './live-state'
import type { LiveState } from './live-state'
import { reapplyPending, saveChange } from './pending-changes'
import type { Token } from './types'

const { put, live, toasts } = vi.hoisted(() => {
  const live = { state: null as unknown }
  const toasts = { error: vi.fn() }
  // Nuxt imports these automatically.
  vi.stubGlobal('useLiveStore', () => live)
  vi.stubGlobal('useToastsStore', () => toasts)
  return { put: vi.fn(), live, toasts }
})

vi.mock('./api', () => ({ api: { put } }))

let requests: { x: number, resolve: () => void, reject: (error: Error) => void }[]

function token(): Token {
  return (live.state as LiveState).tokens.t!
}

function move(x: number) {
  saveChange('tokens', token(), '/position', { x })
}

/** Receives a token from the server, like the live store does. */
function receive(change: Partial<Token>) {
  const event = { type: 'token.saved' as const, data: { ...token(), ...change } }
  live.state = applyEvent(live.state as LiveState, event)
  reapplyPending(live.state as LiveState, event)
}

async function settle(action: () => void) {
  action()
  await new Promise(resolve => setTimeout(resolve))
}

beforeEach(() => {
  requests = []
  put.mockReset().mockImplementation((_path, body) => new Promise<void>((resolve, reject) => requests.push({ x: body.x, resolve, reject })))
  toasts.error.mockReset()
  live.state = { tokens: { t: { id: 't', name: 'Goblin', x: 0, y: 0 } } }
})

describe('unsaved changes', () => {
  it('stay visible when an older event arrives', async () => {
    move(100)
    move(200)
    receive({ x: 100 })
    expect(token().x).toBe(200)
    await settle(() => requests[0]!.resolve())
    receive({ x: 200 })
    await settle(() => requests[1]!.resolve())
    expect(token().x).toBe(200)
  })

  it('are sent one after the other, skipping values in between', async () => {
    move(100)
    move(200)
    move(300)
    expect(requests.map(request => request.x)).toEqual([100])
    await settle(() => requests[0]!.resolve())
    expect(requests.map(request => request.x)).toEqual([100, 300])
    await settle(() => requests[1]!.resolve())
  })

  it('go back to the confirmed value when all of them fail', async () => {
    move(100)
    move(200)
    await settle(() => requests[0]!.reject(new Error('rejected')))
    expect(token().x).toBe(200)
    await settle(() => requests[1]!.reject(new Error('rejected')))
    expect(token().x).toBe(0)
    expect(toasts.error).toHaveBeenCalledTimes(2)
  })

  it('go back to the last saved value when a later one fails', async () => {
    move(100)
    move(200)
    await settle(() => requests[0]!.resolve())
    await settle(() => requests[1]!.reject(new Error('rejected')))
    expect(token().x).toBe(100)
  })

  it('keep changes that others make to the same token', async () => {
    move(100)
    receive({ x: 0, name: 'Boss' })
    expect(token()).toMatchObject({ x: 100, name: 'Boss' })
    await settle(() => requests[0]!.reject(new Error('rejected')))
    expect(token()).toMatchObject({ x: 0, name: 'Boss' })
  })

  it('give way to a newer value from the server once they are confirmed', async () => {
    move(100)
    receive({ x: 100 })
    receive({ x: 500 })
    await settle(() => requests[0]!.resolve())
    expect(token().x).toBe(500)
  })
})
