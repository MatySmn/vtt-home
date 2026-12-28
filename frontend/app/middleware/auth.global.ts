// Sends everyone who hasn't signed in to the login page. The shared display
// uses its secret link instead.
export default defineNuxtRouteMiddleware(async (to) => {
  if (to.path.startsWith('/display/')) {
    return
  }
  const auth = useAuth()
  if (to.path === '/login') {
    auth.status.value = null // The server may have ended the session since it was last asked.
  }
  const status = await auth.load().catch(() => null)
  if (to.path === '/login') {
    return status?.authenticated ? navigateTo('/') : undefined
  }
  if (status && !status.authenticated) {
    return navigateTo({ path: '/login', query: { redirect: to.fullPath } })
  }
})
