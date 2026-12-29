import { isAuthenticated, requireCsrfHeader, jsonResponse } from '../_lib/auth.js';
import { readJson, writeJson } from '../_lib/r2.js';
import { DEFAULT_POSTS } from '../_lib/defaults.js';

async function getAllPosts(env) {
  const savedIndex = await readJson(env.MEDIA, 'blog/index.json', null);
  if (Array.isArray(savedIndex) && savedIndex.length > 0) {
    return savedIndex;
  }
  return DEFAULT_POSTS.map(({ slug, title, summary, cover, status, publishedAt, author }) => ({
    slug,
    title,
    summary,
    cover,
    status,
    publishedAt,
    author
  }));
}

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  const slug = url.searchParams.get('slug');
  const authed = await isAuthenticated(env, request);

  if (slug) {
    const saved = await readJson(env.MEDIA, `blog/posts/${slug}.json`, null);
    const post = saved || DEFAULT_POSTS.find((p) => p.slug === slug);
    if (!post) return jsonResponse({ error: 'Not found' }, 404);
    if (post.status !== 'published' && !authed) return jsonResponse({ error: 'Unauthorized' }, 401);
    return jsonResponse({ post });
  }

  const index = await getAllPosts(env);
  const posts = authed ? index : index.filter((p) => p.status === 'published');
  return jsonResponse({ posts });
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

  const title = String(body?.title || '').trim();
  const slug = slugify(body?.slug || title);
  const summary = String(body?.summary || '').trim().slice(0, 160);
  const cover = String(body?.cover || '/assets/img/team-lobby.jpg').trim();
  const status = body?.status === 'draft' ? 'draft' : 'published';
  const postBody = String(body?.body || '').trim();

  if (!title || !slug || !postBody) {
    return jsonResponse({ error: 'Title, slug, and body are required' }, 400);
  }

  let index = await readJson(env.MEDIA, 'blog/index.json', null);
  if (!Array.isArray(index) || index.length === 0) {
    // Seed defaults into R2 on first edit so starter articles remain intact
    for (const def of DEFAULT_POSTS) {
      await writeJson(env.MEDIA, `blog/posts/${def.slug}.json`, def);
    }
    index = DEFAULT_POSTS.map(({ slug: s, title: t, summary: sum, cover: c, status: st, publishedAt, author }) => ({
      slug: s,
      title: t,
      summary: sum,
      cover: c,
      status: st,
      publishedAt,
      author
    }));
  }

  const existing = index.find((p) => p.slug === slug);
  const publishedAt = existing?.publishedAt || new Date().toISOString();
  const postRecord = {
    slug,
    title,
    summary,
    cover,
    status,
    publishedAt,
    updatedAt: new Date().toISOString(),
    author: 'All Clean Team',
    body: postBody
  };

  await writeJson(env.MEDIA, `blog/posts/${slug}.json`, postRecord);

  const meta = { slug, title, summary, cover, status, publishedAt, author: 'All Clean Team' };
  const idx = index.findIndex((p) => p.slug === slug);
  if (idx >= 0) index[idx] = meta;
  else index.unshift(meta);

  await writeJson(env.MEDIA, 'blog/index.json', index);
  return jsonResponse({ ok: true, post: postRecord });
}

export async function onRequestDelete({ env, request }) {
  if (!requireCsrfHeader(request)) return jsonResponse({ error: 'Missing security header' }, 403);
  if (!(await isAuthenticated(env, request))) return jsonResponse({ error: 'Unauthorized' }, 401);

  const url = new URL(request.url);
  const slug = slugify(url.searchParams.get('slug'));
  if (!slug) return jsonResponse({ error: 'Slug required' }, 400);

  let index = await getAllPosts(env);
  index = index.filter((p) => p.slug !== slug);
  await writeJson(env.MEDIA, 'blog/index.json', index);
  if (env.MEDIA) {
    await env.MEDIA.delete(`blog/posts/${slug}.json`);
  }
  return jsonResponse({ ok: true });
}
