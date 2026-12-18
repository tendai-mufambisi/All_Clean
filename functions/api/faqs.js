import { isAuthenticated, requireCsrfHeader, jsonResponse } from '../_lib/auth.js';
import { readJson, writeJson } from '../_lib/r2.js';
import { DEFAULT_FAQS } from '../_lib/defaults.js';

export async function onRequestGet({ env }) {
  const saved = await readJson(env.MEDIA, 'site/faq.json', null);
  return jsonResponse({ faqs: Array.isArray(saved) && saved.length ? saved : DEFAULT_FAQS });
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

  const list = Array.isArray(body?.faqs) ? body.faqs : null;
  if (!list) return jsonResponse({ error: 'faqs array required' }, 400);

  const clean = list
    .map((item, idx) => ({
      id: String(item.id || `faq-${idx + 1}`).slice(0, 64),
      question: String(item.question || '').trim(),
      answer: String(item.answer || '').trim()
    }))
    .filter((item) => item.question && item.answer);

  await writeJson(env.MEDIA, 'site/faq.json', clean);
  return jsonResponse({ ok: true, faqs: clean });
}
