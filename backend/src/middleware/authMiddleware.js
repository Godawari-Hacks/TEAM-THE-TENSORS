import { auth } from '../lib/auth.js';

export async function attachUserOptional(req, _res, next) {
  try {
    const session = await auth.api.getSession({
      headers: req.headers,
    });

    req.user = session?.user || null;
    req.session = session?.session || null;

    next();
  } catch (error) {
    next(error);
  }
}

export async function requireAuth(req, res, next) {
  try {
    const session = await auth.api.getSession({
      headers: req.headers,
    });

    if (!session?.user) {
      return res.status(401).json({
        error: 'Authentication required',
      });
    }

    req.user = session.user;
    req.session = session.session;

    next();
  } catch (error) {
    next(error);
  }
}