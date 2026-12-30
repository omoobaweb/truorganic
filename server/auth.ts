import type { VercelRequest } from '@vercel/node';
import jwt from 'jsonwebtoken';

export interface AdminClaims { sub: string; email: string; role: 'admin' }

export function issueAdminToken(email: string): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error('JWT_SECRET must be configured with at least 32 characters.');
  return jwt.sign({ email, role: 'admin' }, secret, { subject: email, expiresIn: '8h', issuer: 'truorganic-marketplace' });
}

export function requireAdmin(req: VercelRequest): AdminClaims {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error('JWT_SECRET must be configured with at least 32 characters.');
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) throw new Error('Administrator authentication is required.');
  try {
    const claims = jwt.verify(token, secret, { issuer: 'truorganic-marketplace' }) as AdminClaims;
    if (claims.role !== 'admin' || !claims.email) throw new Error('Invalid administrator role.');
    return claims;
  } catch {
    throw new Error('Your administrator session is invalid or has expired.');
  }
}
