export type SocketStatus = 'connecting' | 'open' | 'reconnecting' | 'unauthorized' | 'notFound'

export interface ServerMessage {
  type: string
  data?: unknown
}

interface Handlers {
  onMessage: (message: ServerMessage) => void
  onStatus: (status: SocketStatus) => void
}

const CLOSE_UNAUTHORIZED = 4401
const CLOSE_NOT_FOUND = 4404
const MAX_RETRY_DELAY_MS = 5000
// The server sends at least a tick every 15 s, so silence means the connection is dead.
const SILENCE_LIMIT_MS = 40_000

/**
 * Keeps a WebSocket to the server open. After every reconnect the server
 * starts with a fresh snapshot, so no missed message needs to be replayed.
 */
export class LiveSocket {
  private socket: WebSocket | null = null
  private retries = 0
  private retryTimer = 0
  private silenceTimer = 0
  private stopped = false

  constructor(private readonly path: string, private readonly handlers: Handlers) {}

  start(): void {
    window.addEventListener('online', this.reconnectNow)
    document.addEventListener('visibilitychange', this.reconnectNow)
    this.connect()
  }

  stop(): void {
    this.stopped = true
    window.removeEventListener('online', this.reconnectNow)
    document.removeEventListener('visibilitychange', this.reconnectNow)
    clearTimeout(this.retryTimer)
    clearTimeout(this.silenceTimer)
    this.socket?.close()
  }

  send(type: string, data: unknown): void {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ type, data }))
    }
  }

  private connect(): void {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const socket = new WebSocket(`${protocol}//${location.host}${this.path}`)
    this.socket = socket
    this.handlers.onStatus(this.retries === 0 ? 'connecting' : 'reconnecting')
    socket.onmessage = (event) => {
      this.retries = 0
      this.watchSilence()
      this.handlers.onMessage(JSON.parse(event.data))
    }
    socket.onopen = () => {
      this.watchSilence()
      this.handlers.onStatus('open')
    }
    socket.onclose = event => this.closed(socket, event.code)
  }

  private closed(socket: WebSocket, code: number): void {
    if (socket !== this.socket || this.stopped) {
      return
    }
    clearTimeout(this.silenceTimer)
    if (code === CLOSE_UNAUTHORIZED || code === CLOSE_NOT_FOUND) {
      this.handlers.onStatus(code === CLOSE_UNAUTHORIZED ? 'unauthorized' : 'notFound')
      return
    }
    this.handlers.onStatus('reconnecting')
    const delay = Math.min(MAX_RETRY_DELAY_MS, 500 * 2 ** this.retries)
    this.retries++
    this.retryTimer = window.setTimeout(() => this.connect(), delay)
  }

  private watchSilence(): void {
    clearTimeout(this.silenceTimer)
    this.silenceTimer = window.setTimeout(() => this.socket?.close(), SILENCE_LIMIT_MS)
  }

  /** Reconnects at once when the network returns or the page becomes visible. */
  private reconnectNow = (): void => {
    if (document.visibilityState !== 'visible' || this.stopped || this.socket?.readyState === WebSocket.OPEN) {
      return
    }
    if (this.socket?.readyState === WebSocket.CONNECTING) {
      return
    }
    clearTimeout(this.retryTimer)
    this.connect()
  }
}
