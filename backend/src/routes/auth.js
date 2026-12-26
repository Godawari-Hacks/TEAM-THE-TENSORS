import { Router } from 'express';
import { z } from 'zod';
import { prisma, appendAuditLog } from '../db/database.js';
import { hashPassword, verifyPassword, signJwt } from '../utils/auth.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1).max(100).optional(),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/register', async (req, res, next) => {
  try {
    const parsed = RegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid registration payload', details: parsed.error.flatten() });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const user = await prisma.user.create({
      data: {
        email,
        name: parsed.data.name || email.split('@')[0],
        passwordHash: hashPassword(parsed.data.password),
      },
      select: { id: true, email: true, name: true, createdAt: true },
    });

    await appendAuditLog({ action: 'auth.register', userId: user.id, ip: req.ip });

    const token = signJwt({ sub: user.id, email: user.email });
    return res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid login payload' });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    await appendAuditLog({ action: 'auth.login', userId: user.id, ip: req.ip });
    const token = signJwt({ sub: user.id, email: user.email });
    return res.json({
      token,
      user: { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.sub },
      select: { id: true, email: true, name: true, createdAt: true },
    });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json({ user });
  } catch (err) {
    next(err);
  }
});

export default router;
