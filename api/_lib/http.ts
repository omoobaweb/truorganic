import type { VercelRequest, VercelResponse } from '@vercel/node';

export function methodNotAllowed(res: VercelResponse, methods: string[]) {
  res.setHeader('Allow', methods.join(', '));
  return res.status(405).json({ error: 'Method not allowed.' });
}

export function fail(res: VercelResponse, error: unknown) {
  const message = error instanceof Error ? error.message : 'Unexpected server error.';
  const status = message.includes('not configured') ? 503 : 400;
  return res.status(status).json({ error: message });
}

export function body<T>(req: VercelRequest): T {
  if (!req.body || typeof req.body !== 'object') throw new Error('A valid JSON request body is required.');
  return req.body as T;
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  // Constant-time comparison for equal-length values.
  const crypto = require('node:crypto') as typeof import('node:crypto');
  return crypto.timingSafeEqual(left, right);
}
