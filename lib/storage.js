import { get, head, put, BlobPreconditionFailedError } from '@vercel/blob';

const path = process.env.VERCEL_ENV === 'production'
  ? 'tournaments/palakasan-2026.json'
  : 'preview/palakasan-2026.json';

export async function readRecord() {
  const file = await get(path, { access: 'private', useCache: false });
  if (!file) return null;
  const record = await new Response(file.stream).json();
  if (!Number.isSafeInteger(record.revision) || record.revision < 1 || !record.state || !file.blob.etag) {
    throw new Error('Invalid stored tournament');
  }
  return { ...record, etag: file.blob.etag };
}

export async function writeRecord(record, previous) {
  try {
    await put(path, JSON.stringify(record), {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false,
      ...(previous ? { ifMatch: previous.etag } : { allowOverwrite: false }),
    });
    return true;
  } catch (error) {
    if (error instanceof BlobPreconditionFailedError && previous) {
      // The download ETag can differ from the storage API's write token.
      // Read metadata first so a concurrent edit invalidates the retry.
      const metadata = await head(path);
      const latest = await readRecord();
      if (latest?.revision !== previous.revision || metadata.etag === previous.etag) return false;
      try {
        await put(path, JSON.stringify(record), {
          access: 'private',
          contentType: 'application/json',
          addRandomSuffix: false,
          ifMatch: metadata.etag,
        });
        return true;
      } catch (retryError) {
        if (retryError instanceof BlobPreconditionFailedError) return false;
        throw retryError;
      }
    }
    if (error instanceof BlobPreconditionFailedError) return false;
    if (!previous && await readRecord()) return false;
    throw error;
  }
}
