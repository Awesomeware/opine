import { getAuth } from '../../layers/auth/server/auth'

export default defineNitroPlugin(() => {
  // Nitro invokes plugins synchronously. Keep configuration errors synchronous so startup fails.
  getAuth()
})
