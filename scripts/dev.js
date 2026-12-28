import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import session from '../api/session.js';
import { handleWorkspace } from '../api/workspace.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const headers = JSON.parse(await readFile(resolve(root, 'vercel.json'))).headers[0].headers;
const files = new Set(['index.html','src/app.js','src/cloud-storage.js','src/workspace.js',
  'src/styles.css','src/engine.js','src/data.js']);
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html' };

// Each development server has an isolated, temporary workspace.
let record = null;
const memory = {
  readRecord: async () => record,
  async writeRecord(next, previous) {
    if (record !== previous) return false;
    record = next;
    return true;
  },
};

createServer(async (req, res) => {
  for (const {key, value} of headers) res.setHeader(key, value);
  const url = new URL(req.url, 'http://localhost');
  const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  if (files.has(file)) {
    res.setHeader('Content-Type', types[file.split('.').pop()] + '; charset=utf-8');
    return res.end(await readFile(resolve(root, file)));
  }
  if (!['api/session', 'api/workspace'].includes(file)) {
    res.writeHead(404);
    return res.end();
  }
  req.query = Object.fromEntries(url.searchParams);
  res.status = code => { res.statusCode = code; return res; };
  res.json = value => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(value));
  };
  try {
    let body = '';
    req.setEncoding('utf8');
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 4500000) return res.status(413).json({error: 'File too large'});
    }
    if (body) req.body = JSON.parse(body);
    if (file === 'api/session') return await session(req, res);
    await handleWorkspace(req, res, memory);
  } catch {
    res.status(400).json({error: 'Invalid request'});
  }
}).listen(Number(process.env.PORT ?? 5173), '127.0.0.1', function () {
  console.log('http://127.0.0.1:' + this.address().port);
});
