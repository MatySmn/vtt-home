import { api } from '~/lib/api'

export interface AuthStatus {
  /** False until the admin account is created on the server. */
  hasAdmin: boolean
  authenticated: boolean
}

export function useAuth() {
  const status = useState<AuthStatus | null>('auth-status', () => null)

  async function load(): Promise<AuthStatus> {
    status.value ??= await api.get<AuthStatus>('/api/auth')
    return status.value
  }

  async function login(username: string, password: string) {
    await api.post('/api/auth/login', { username, password })
    status.value = { hasAdmin: true, authenticated: true }
  }

  async function logout() {
    await api.post('/api/auth/logout')
    status.value = null
    await navigateTo('/login')
  }

  return { status, load, login, logout }
}
