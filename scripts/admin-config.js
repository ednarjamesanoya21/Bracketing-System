import { randomBytes, scryptSync } from 'node:crypto';
import { writeFileSync } from 'node:fs';

// Generate the login file outside the project. Pipe stdout into a secret store.
const [email, file] = process.argv.slice(2);
if (!email || !file) throw new Error('Specify the admin email and private output file.');
const password = randomBytes(24).toString('base64url');
const salt = randomBytes(16).toString('base64url');
const hash = scryptSync(password, salt, 32, {
  N: 32768, r: 8, p: 3, maxmem: 67108864,
}).toString('base64url');
const signingKey = randomBytes(32).toString('base64url');
writeFileSync(file, ['Palakasan Tournament Desk', 'Admin sign in', '', 'Email', email,
  '', 'Site password', password, ''].join('\n'), { mode: 0o600, flag: 'wx' });
process.stdout.write(JSON.stringify({email: email.trim().toLowerCase(), salt, hash, signingKey}));
