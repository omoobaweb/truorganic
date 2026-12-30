import type { VercelRequest, VercelResponse } from '@vercel/node';
import bcrypt from 'bcryptjs';
import { issueAdminToken } from '../../server/auth';
import { body, fail, methodNotAllowed, safeEqual } from '../../server/http';

interface LoginInput { email?: string; password?: string }

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  try {
    const input = body<LoginInput>(req);
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const passwordHash = process.env.ADMIN_PASSWORD_HASH;
    if (!adminEmail || !passwordHash) throw new Error('Administrator credentials are not configured.');
    const email = String(input.email || '').trim().toLowerCase();
    const password = String(input.password || '');
    if (!email || !password || !safeEqual(email, adminEmail) || !(await bcrypt.compare(password, passwordHash))) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    return res.status(200).json({ token: issueAdminToken(email), expiresIn: 28800, user: { email, role: 'admin' } });
  } catch (error) {
    return fail(res, error);
  }
}
