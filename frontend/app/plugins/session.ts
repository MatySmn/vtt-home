import { onUnauthorized } from '~/lib/api'

/** Asks for the password again once the server no longer accepts the session. */
export default defineNuxtPlugin(() => {
  const { status } = useAuth()
  const router = useRouter()
  onUnauthorized(() => {
    status.value = null
    const { path, fullPath } = router.currentRoute.value
    if (path !== '/login') {
      router.push({ path: '/login', query: { redirect: fullPath } })
    }
  })
})
