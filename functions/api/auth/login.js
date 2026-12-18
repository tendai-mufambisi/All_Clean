import {
  verifyPassword,
  createSessionCookie,
  requireCsrfHeader,
  jsonResponse,
  slowFailDelay
} from '../../_lib/auth.js';

export async function onRequestPost({ env, request }) {
  if (!requireCsrfHeader(request)) {
    return jsonResponse({ error: 'Missing security header' }, 403);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON' }, 400);
  }

  const ok = await verifyPassword(env, body?.password);
  if (!ok) {
    await slowFailDelay();
    return jsonResponse({ error: 'Incorrect password' }, 401);
  }

  const cookie = await createSessionCookie(env, request);
  return jsonResponse({ ok: true }, 200, { 'Set-Cookie': cookie });
}
