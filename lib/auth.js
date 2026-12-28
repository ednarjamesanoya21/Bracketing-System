import { scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { SignJWT, jwtVerify } from 'jose';

const derive = promisify(scrypt);
const cookieName = '__Host-palakasan';
const lifetime = 8 * 60 * 60;

function credentials() {
  const { email, salt, hash, signingKey } = JSON.parse(process.env.PALAKASAN_ADMIN);
  const key = Buffer.from(signingKey, 'base64url');
  const verifier = Buffer.from(hash, 'base64url');
  if (!email || !salt || verifier.length !== 32 || key.length !== 32) {
    throw new Error('Invalid administrator configuration');
  }
  return { email, salt, verifier, key };
}

export function sameOriginJson(req) {
  const origin = req.headers.origin;
  const host = req.headers.host;
  const local = process.env.VERCEL !== '1' && /^(localhost|127\.0\.0\.1):\d+$/.test(host);
  return origin === (local ? 'http://' : 'https://') + host
    && req.headers['content-type']?.split(';')[0].trim() === 'application/json';
}

export async function authenticate(body, host) {
  const { email, salt, verifier, key } = credentials();
  if (typeof body?.email !== 'string' || typeof body.password !== 'string'
      || body.password.length > 256 || !body.password) return null;

  const candidate = await derive(body.password, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 67108864 });
  if (!timingSafeEqual(candidate, verifier) || body.email.trim().toLowerCase() !== email) return null;

  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setAudience(host)
    .setSubject(email)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + lifetime)
    .sign(key);
}

export function sessionCookie(token) {
  return cookieName + '=' + token + '; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age='
    + (token ? lifetime : 0);
}

export async function isAdmin(req) {
  const cookie = req.headers.cookie?.split(/;\s*/).find(part => part.startsWith(cookieName + '='));
  if (!cookie || !process.env.PALAKASAN_ADMIN) return false;
  try {
    const { email, key } = credentials();
    await jwtVerify(cookie.slice(cookieName.length + 1), key, {
      algorithms: ['HS256'], audience: req.headers.host, subject: email,
      requiredClaims: ['exp', 'iat'], maxTokenAge: lifetime,
    });
    return true;
  } catch {
    return false;
  }
}
