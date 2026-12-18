import { DEFAULT_POSTS, SITE_URL } from './_lib/defaults.js';
import { readJson } from './_lib/r2.js';

export async function onRequestGet({ env }) {
  const savedIndex = await readJson(env.MEDIA, 'blog/index.json', null);
  const rawPosts = Array.isArray(savedIndex) && savedIndex.length > 0 ? savedIndex : DEFAULT_POSTS;
  const posts = rawPosts.filter((p) => p.status === 'published');

  const staticPages = [
    { loc: `${SITE_URL}/`, priority: '1.0' },
    { loc: `${SITE_URL}/about`, priority: '0.8' },
    { loc: `${SITE_URL}/services`, priority: '0.9' },
    { loc: `${SITE_URL}/faq`, priority: '0.7' },
    { loc: `${SITE_URL}/blog`, priority: '0.8' },
    { loc: `${SITE_URL}/contact`, priority: '0.8' }
  ];

  const urls = [
    ...staticPages.map(
      (p) => `  <url>\n    <loc>${p.loc}</loc>\n    <priority>${p.priority}</priority>\n  </url>`
    ),
    ...posts.map(
      (p) =>
        `  <url>\n    <loc>${SITE_URL}/blog/${p.slug}</loc>\n    <lastmod>${(p.updatedAt || p.publishedAt || new Date().toISOString()).slice(0, 10)}</lastmod>\n    <priority>0.7</priority>\n  </url>`
    )
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' }
  });
}
