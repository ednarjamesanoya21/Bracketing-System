import { isAdmin, sameOriginJson } from '../lib/auth.js';
import * as blobStore from '../lib/storage.js';
import { createInitialState } from '../src/data.js';
import { validateState } from '../src/workspace.js';

const desk = { slug: 'palakasan-2026', year: 2026 };
const conflict = { error: 'The bracket changed in another window. Refresh and try again.' };

export default function workspace(req, res) {
  return handleWorkspace(req, res, blobStore);
}

export async function handleWorkspace(req, res, {readRecord, writeRecord}) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Vary', 'Cookie');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Unsupported method.' });
  }
  const admin = await isAdmin(req);
  if (req.method === 'POST' && (!admin || !sameOriginJson(req))) {
    return res.status(403).json({ error: 'Sign in as admin to make changes.' });
  }

  try {
    if (req.method === 'GET') {
      if (req.query.list === '1') return res.status(200).json({ workspaces: [desk] });
      if (req.query.slug && req.query.slug !== desk.slug) {
        return res.status(404).json({ error: 'Tournament year unavailable.' });
      }
      const saved = await readRecord();
      return res.status(200).json({
        workspace: { ...desk, revision: saved?.revision ?? 0 },
        state: saved ? validateState(saved.state) : createInitialState(),
        role: admin ? 'admin' : 'viewer',
      });
    }

    const { revision, state, slug, publish } = req.body ?? {};
    if (slug !== desk.slug || !Number.isSafeInteger(revision) || revision < 0) {
      return res.status(400).json({ error: 'Invalid tournament or revision.' });
    }
    if (revision === 0 && publish !== true) {
      return res.status(409).json({ error: 'Choose a starting bracket before editing.' });
    }
    if (Buffer.byteLength(JSON.stringify(req.body)) > 4_000_000) {
      return res.status(413).json({ error: 'The tournament exceeds the 4 MB limit.' });
    }
    try {
      validateState(state);
    } catch {
      return res.status(400).json({ error: 'Invalid tournament data. Check the backup file.' });
    }
    const current = await readRecord();
    if ((current?.revision ?? 0) !== revision) return res.status(409).json(conflict);
    const record = { state, revision: revision + 1 };
    if (!await writeRecord(record, current)) return res.status(409).json(conflict);
    return res.status(200).json({ revision: record.revision });
  } catch (error) {
    console.error('Workspace storage error', error.name);
    return res.status(503).json({ error: 'The tournament could not be loaded or saved. Try again.' });
  }
}
