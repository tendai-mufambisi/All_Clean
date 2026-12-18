export async function readJson(bucket, key, fallback = null) {
  if (!bucket) return fallback;
  try {
    const obj = await bucket.get(key);
    if (!obj) return fallback;
    return await obj.json();
  } catch {
    return fallback;
  }
}

export async function writeJson(bucket, key, data) {
  if (!bucket) throw new Error('R2 MEDIA bucket not bound');
  await bucket.put(key, JSON.stringify(data, null, 2), {
    httpMetadata: { contentType: 'application/json; charset=utf-8' }
  });
}
