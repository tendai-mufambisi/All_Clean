import { clearSessionCookie, requireCsrfHeader, jsonResponse } from '../../_lib/auth.js';

export async function onRequestPost({ request }) {
  if (!requireCsrfHeader(request)) {
    return jsonResponse({ error: 'Missing security header' }, 403);
  }
  return jsonResponse({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie(request) });
}
