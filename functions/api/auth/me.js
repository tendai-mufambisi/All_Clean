import { isAuthenticated, jsonResponse } from '../../_lib/auth.js';

export async function onRequestGet({ env, request }) {
  const authenticated = await isAuthenticated(env, request);
  return jsonResponse({ authenticated });
}
