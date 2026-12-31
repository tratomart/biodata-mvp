import { destroyAdminSession } from '../../utils/adminAuth'

export default defineEventHandler((event) => {
  destroyAdminSession(event)
  return { ok: true }
})
