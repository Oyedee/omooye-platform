import type { NextFunction, Request, Response } from 'express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence for cookie-authenticated requests (API spec §2): a state-changing request
 * that carries an Origin header must come from the website. Requests without one
 * (server-to-server, curl, tests) pass; browsers always send Origin on these methods.
 */
export function originCheck(allowedOrigin: string) {
  const allowed = new URL(allowedOrigin).origin;
  return (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (SAFE_METHODS.has(req.method) || origin === undefined || origin === allowed) {
      next();
      return;
    }
    res.status(403).json({ success: false, message: 'Request origin not allowed' });
  };
}
