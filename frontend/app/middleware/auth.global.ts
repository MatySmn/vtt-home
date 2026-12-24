// Sends to the login page when the instance has a password and the user hasn't
// signed in. The shared display uses its secret link instead.
export default defineNuxtRouteMiddleware(async (to) => {
  if (to.path === '/login' || to.path.startsWith('/display/')) {
    return
  }
  const status = await useAuth().load().catch(() => null)
  if (status?.required && !status.authenticated) {
    return navigateTo({ path: '/login', query: { redirect: to.fullPath } })
  }
})
