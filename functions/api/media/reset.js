import { isAuthenticated, requireCsrfHeader, jsonResponse } from '../../_lib/auth.js';
import { readJson, writeJson } from '../../_lib/r2.js';
import { DEFAULT_MEDIA } from '../../_lib/defaults.js';

export async function onRequestPost({ env, request }) {
  if (!requireCsrfHeader(request)) {
    return jsonResponse({ error: 'Missing security header' }, 403);
  }
  if (!(await isAuthenticated(env, request))) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON' }, 400);
  }

  const slot = String(body?.slot || '').trim();
  if (!slot || !DEFAULT_MEDIA[slot]) {
    return jsonResponse({ error: 'Unknown media slot' }, 400);
  }

  const savedMedia = (await readJson(env.MEDIA, 'site/media.json', {})) || {};
  delete savedMedia[slot];
  await writeJson(env.MEDIA, 'site/media.json', savedMedia);

  return jsonResponse({ ok: true, url: DEFAULT_MEDIA[slot].url });
}
