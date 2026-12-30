import type { VercelRequest, VercelResponse } from '@vercel/node';
import { timingSafeEqual } from 'node:crypto';

export function methodNotAllowed(res: VercelResponse, methods: string[]) {
  res.setHeader('Allow', methods.join(', '));
  return res.status(405).json({ error: 'Method not allowed.' });
}

export function fail(res: VercelResponse, error: unknown) {
  const message = error instanceof Error ? error.message : 'Unexpected server error.';
  const normalized = message.toLowerCase();
  if (normalized.includes('not configured') || normalized.includes('must be configured')) return res.status(503).json({ error: message });
  const isClientError = /required|invalid|unavailable|insufficient|not found|must be|no longer|at least|cannot be lower/.test(normalized);
  if (isClientError) return res.status(400).json({ error: message });
  console.error('Marketplace API failure:', error);
  return res.status(500).json({ error: 'An unexpected marketplace error occurred.' });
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
  return timingSafeEqual(left, right);
}
