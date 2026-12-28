import { authenticate, sameOriginJson, sessionCookie } from '../lib/auth.js';

export default async function session(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!['POST', 'DELETE'].includes(req.method)) {
    res.setHeader('Allow', 'POST, DELETE');
    return res.status(405).json({ error: 'Unsupported method.' });
  }
  if (!sameOriginJson(req)) return res.status(403).json({ error: 'Open the tournament site to sign in.' });
  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', sessionCookie(''));
    return res.status(200).json({ role: 'viewer' });
  }

  try {
    const token = await authenticate(req.body, req.headers.host);
    if (!token) return res.status(401).json({ error: 'Check your email and site password.' });
    res.setHeader('Set-Cookie', sessionCookie(token));
    return res.status(200).json({ role: 'admin' });
  } catch {
    return res.status(503).json({ error: 'Admin sign-in is temporarily unavailable.' });
  }
}
