import {
  isAuthenticated,
  verifyPassword,
  updatePassword,
  createSessionCookie,
  requireCsrfHeader,
  jsonResponse,
  slowFailDelay
} from '../../_lib/auth.js';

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

  const { currentPassword, newPassword } = body || {};
  if (!newPassword || String(newPassword).length < 8) {
    return jsonResponse({ error: 'New password must be at least 8 characters' }, 400);
  }

  const ok = await verifyPassword(env, currentPassword);
  if (!ok) {
    await slowFailDelay();
    return jsonResponse({ error: 'Current password is incorrect' }, 401);
  }

  await updatePassword(env, String(newPassword));
  const cookie = await createSessionCookie(env, request);
  return jsonResponse({ ok: true }, 200, { 'Set-Cookie': cookie });
}
