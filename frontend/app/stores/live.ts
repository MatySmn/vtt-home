import { defineStore } from 'pinia'
import { applyEvent } from '~/lib/live-state'
import type { LiveEvent, LiveState } from '~/lib/live-state'
import { LiveSocket } from '~/lib/live-socket'
import type { ServerMessage, SocketStatus } from '~/lib/live-socket'
import { reapplyPending } from '~/lib/pending-changes'
import { isOutdated } from '~/lib/plugin-data'
import type { Point, Viewport } from '~/lib/types'

export interface Ping extends Point {
  sceneId: string
}

/** The live state of one campaign, kept in sync over a WebSocket. */
export const useLiveStore = defineStore('live', () => {
  const state = ref<LiveState | null>(null)
  const status = ref<SocketStatus>('connecting')
  const displays = ref<Viewport[]>([])
  const campaignDeleted = ref(false)
  const pingListeners = new Set<(ping: Ping) => void>()
  let socket: LiveSocket | null = null

  /** Connects to a campaign and returns a function that closes exactly this connection. */
  function connect(path: string): () => void {
    socket?.stop()
    state.value = null
    displays.value = []
    campaignDeleted.value = false
    const connection = new LiveSocket(path, { onMessage: receive, onStatus: next => (status.value = next) })
    socket = connection
    connection.start()
    return () => {
      connection.stop()
      if (socket === connection) {
        socket = null
      }
    }
  }

  function receive(message: ServerMessage) {
    switch (message.type) {
      case 'tick':
        return
      case 'presence':
        displays.value = (message.data as { displays: Viewport[] }).displays
        return
      case 'ping':
        pingListeners.forEach(listener => listener(message.data as Ping))
        return
      case 'campaign.deleted':
        campaignDeleted.value = true
        return
      default:
        if (isOutdated(message as LiveEvent)) {
          return
        }
        state.value = applyEvent(state.value, message as LiveEvent)
        reapplyPending(state.value, message as LiveEvent)
    }
  }

  function onPing(listener: (ping: Ping) => void): () => void {
    pingListeners.add(listener)
    return () => pingListeners.delete(listener)
  }

  function sendPing(sceneId: string, point: Point) {
    socket?.send('ping', { sceneId, x: point.x, y: point.y })
  }

  function sendViewport(viewport: Viewport) {
    socket?.send('viewport', viewport)
  }

  return { state, status, displays, campaignDeleted, connect, onPing, sendPing, sendViewport }
})
