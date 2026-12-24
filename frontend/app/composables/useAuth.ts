import { api } from '~/lib/api'

export interface AuthStatus {
  required: boolean
  authenticated: boolean
}

export function useAuth() {
  const status = useState<AuthStatus | null>('auth-status', () => null)

  async function load(): Promise<AuthStatus> {
    status.value ??= await api.get<AuthStatus>('/api/auth')
    return status.value
  }

  async function login(password: string) {
    await api.post('/api/auth/login', { password })
    status.value = { required: true, authenticated: true }
  }

  async function logout() {
    await api.post('/api/auth/logout')
    status.value = null
    await navigateTo('/login')
  }

  return { status, load, login, logout }
}
