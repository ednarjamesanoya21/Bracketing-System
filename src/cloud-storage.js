async function request(url, method = 'GET', payload) {
  const options = { method, cache: 'no-store', credentials: 'same-origin' };
  if (payload) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(payload);
    if (new Blob([options.body]).size > 4_000_000) throw Error('This tournament exceeds 4 MB.');
  }
  const response = await fetch(url, options);
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw Error(result?.error || 'Could not reach the tournament desk. Please try again.');
  }
  return result;
}

export const cloud = {
  load: slug => request('/api/workspace?slug=' + encodeURIComponent(slug)),
  save: (slug, revision, state, publish) => request('/api/workspace', 'POST', {
    slug, revision, state, publish,
  }),
  signIn: (email, password) => request('/api/session', 'POST', { email, password }),
  signOut: () => request('/api/session', 'DELETE', {}),
};
