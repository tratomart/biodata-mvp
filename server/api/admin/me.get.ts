import { getAdminSession, isDefaultAdminPassword } from '../../utils/adminAuth'

export default defineEventHandler((event) => {
  const session = getAdminSession(event)
  return {
    authenticated: Boolean(session),
    email: session?.email || null,
    usingDefaultPassword: isDefaultAdminPassword()
  }
})
