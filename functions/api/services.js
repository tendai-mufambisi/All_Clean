import { isAuthenticated, requireCsrfHeader, jsonResponse } from '../_lib/auth.js';
import { readJson, writeJson } from '../_lib/r2.js';
import { DEFAULT_SERVICES } from '../_lib/defaults.js';

export async function onRequestGet({ env }) {
  const saved = await readJson(env.MEDIA, 'site/services.json', null);
  return jsonResponse({ services: Array.isArray(saved) && saved.length ? saved : DEFAULT_SERVICES });
}

export async function onRequestPost({ env, request }) {
  if (!requireCsrfHeader(request)) return jsonResponse({ error: 'Missing security header' }, 403);
  if (!(await isAuthenticated(env, request))) return jsonResponse({ error: 'Unauthorized' }, 401);

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON' }, 400);
  }

  const list = Array.isArray(body?.services) ? body.services : null;
  if (!list) return jsonResponse({ error: 'services array required' }, 400);

  const clean = list
    .map((item, idx) => ({
      id: String(item.id || `service-${idx + 1}`).slice(0, 64),
      title: String(item.title || '').trim(),
      category: String(item.category || 'Cleaning Solutions').trim(),
      summary: String(item.summary || '').trim(),
      image: String(item.image || '/assets/img/team-lobby.jpg').trim(),
      active: item.active !== false
    }))
    .filter((item) => item.title && item.summary);

  await writeJson(env.MEDIA, 'site/services.json', clean);
  return jsonResponse({ ok: true, services: clean });
}
