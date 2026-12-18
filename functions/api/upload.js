import { isAuthenticated, requireCsrfHeader, jsonResponse } from '../_lib/auth.js';
import { readJson, writeJson } from '../_lib/r2.js';
import { DEFAULT_MEDIA } from '../_lib/defaults.js';

export async function onRequestPost({ env, request }) {
  if (!requireCsrfHeader(request)) {
    return jsonResponse({ error: 'Missing security header' }, 403);
  }
  if (!(await isAuthenticated(env, request))) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }
  if (!env.MEDIA) {
    return jsonResponse({ error: 'R2 MEDIA bucket not bound' }, 500);
  }

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return jsonResponse({ error: 'Invalid form data' }, 400);
  }

  const file = formData.get('file');
  const slot = String(formData.get('slot') || '').trim();
  if (!file || typeof file === 'string') {
    return jsonResponse({ error: 'No file provided' }, 400);
  }

  const contentType = file.type || 'image/jpeg';
  if (!contentType.startsWith('image/')) {
    return jsonResponse({ error: 'Only image files are allowed' }, 400);
  }

  const ext = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
  const safeSlot = (slot || 'asset').replace(/[^a-zA-Z0-9_-]/g, '');
  const key = `uploads/${safeSlot}-${Date.now()}.${ext}`;
  const buf = await file.arrayBuffer();

  await env.MEDIA.put(key, buf, {
    httpMetadata: { contentType }
  });

  const url = `/media/${key}`;

  if (slot && DEFAULT_MEDIA[slot]) {
    const savedMedia = (await readJson(env.MEDIA, 'site/media.json', {})) || {};
    savedMedia[slot] = { url, updatedAt: new Date().toISOString() };
    await writeJson(env.MEDIA, 'site/media.json', savedMedia);
  }

  return jsonResponse({ ok: true, url, slot: slot || null });
}
