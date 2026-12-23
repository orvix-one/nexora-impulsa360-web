import type { Alcance } from './alcance.js'
import type { PortalUser } from './portalAuth.js'

declare global {
  namespace Express {
    interface Request {
      user?: PortalUser
      alcance?: Alcance
      movilUser?: { authUserId: string, token: string, usuario_id: string }
    }
  }
}

export {}
