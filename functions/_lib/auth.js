import { readJson, writeJson } from './r2.js';

const AUTH_KEY = 'site/auth.json';
const COOKIE_NAME = 'ac_session';
const DEFAULT_SALT = 'allclean-init-salt-2026';
const DEFAULT_HASH = '4c965c9c407b93dfc782cc0bc557030fb74f7276bfaf3f60a56ed030d7b09db9';
const SESSION_TTL_SEC = 60 * 60 * 12; // 12 hours

const enc = new TextEncoder();

function toHex(buf) {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function pbkdf2Hex(password, salt) {
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return toHex(bits);
}

export async function getAuthRecord(env) {
  const rec = await readJson(env.MEDIA, AUTH_KEY, null);
  if (rec && rec.salt && rec.hash && rec.secret) return rec;
  return {
    salt: DEFAULT_SALT,
    hash: DEFAULT_HASH,
    secret: rec?.secret || 'ac-hmac-' + DEFAULT_HASH.slice(0, 24)
  };
}

export async function verifyPassword(env, password) {
  const rec = await getAuthRecord(env);
  const candidate = await pbkdf2Hex(String(password || ''), rec.salt);
  return safeEqual(candidate, rec.hash);
}

export async function updatePassword(env, newPassword) {
  const rand = crypto.getRandomValues(new Uint8Array(16));
  const salt = toHex(rand);
  const hash = await pbkdf2Hex(newPassword, salt);
  const secretBytes = crypto.getRandomValues(new Uint8Array(24));
  const secret = toHex(secretBytes);
  await writeJson(env.MEDIA, AUTH_KEY, { salt, hash, secret, updatedAt: new Date().toISOString() });
}

async function signToken(payloadStr, secret) {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payloadStr));
  return toHex(sig);
}

export async function createSessionCookie(env, request) {
  const rec = await getAuthRecord(env);
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC;
  const payload = btoa(JSON.stringify({ exp, role: 'admin' }));
  const sig = await signToken(payload, rec.secret);
  const token = `${payload}.${sig}`;
  const isHttps = new URL(request.url).protocol === 'https:';
  const secureFlag = isHttps ? '; Secure' : '';
  return `${COOKIE_NAME}=${token}; HttpOnly${secureFlag}; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_SEC}`;
}

export function clearSessionCookie(request) {
  const isHttps = new URL(request.url).protocol === 'https:';
  const secureFlag = isHttps ? '; Secure' : '';
  return `${COOKIE_NAME}=; HttpOnly${secureFlag}; SameSite=Strict; Path=/; Max-Age=0`;
}

export async function isAuthenticated(env, request) {
  const cookieHeader = request.headers.get('Cookie') || '';
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]+)`));
  if (!match) return false;
  const [payload, sig] = match[1].split('.');
  if (!payload || !sig) return false;
  try {
    const rec = await getAuthRecord(env);
    const expectedSig = await signToken(payload, rec.secret);
    if (!safeEqual(sig, expectedSig)) return false;
    const data = JSON.parse(atob(payload));
    return typeof data.exp === 'number' && data.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export function requireCsrfHeader(request) {
  return request.headers.get('x-cs') === '1';
}

export function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders
    }
  });
}

export async function slowFailDelay() {
  await new Promise((resolve) => setTimeout(resolve, 900));
}
