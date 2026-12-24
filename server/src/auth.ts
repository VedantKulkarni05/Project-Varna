import { clerkMiddleware, getAuth, type ClerkMiddlewareOptions } from '@clerk/express'
import type { RequestHandler } from 'express'

export function authenticate(options?: ClerkMiddlewareOptions): RequestHandler {
  const clerk = clerkMiddleware(options)
  return (req, res, next) => {
    if (!req.headers.authorization?.startsWith('Bearer ')) return res.sendStatus(401)
    return clerk(req, res, error => {
      if (error) return res.sendStatus(401)
      const auth = getAuth(req)
      if (auth.isAuthenticated && auth.sessionId && auth.sessionId === req.get('X-Varna-Session')) {
        res.locals.owner = auth.userId
      }
      next()
    })
  }
}
