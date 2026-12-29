import { DEFAULT_POSTS, DEFAULT_MEDIA, SITE_URL } from '../_lib/defaults.js';
import { readJson } from '../_lib/r2.js';

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleDateString('en-ZW', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export async function onRequestGet({ env, request }) {
  const [tplRes, savedIndex, savedMedia] = await Promise.all([
    env.ASSETS.fetch(new URL('/blog-template.html', request.url)),
    readJson(env.MEDIA, 'blog/index.json', null),
    readJson(env.MEDIA, 'site/media.json', {})
  ]);

  let html = await tplRes.text();
  const bannerUrl = savedMedia?.banner_blog?.url || DEFAULT_MEDIA.banner_blog.url;
  const rawPosts = Array.isArray(savedIndex) && savedIndex.length > 0 ? savedIndex : DEFAULT_POSTS;
  const posts = rawPosts
    .filter((p) => p.status === 'published')
    .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));

  const title = 'Cleaning & Detergent Guides in Harare, Zimbabwe | All Clean Blog';
  const desc = 'Practical commercial cleaning checklists, concentrated detergent comparisons, and sanitisation guides for Harare and Zimbabwe businesses by All Clean.';
  const canonical = `${SITE_URL}/blog`;

  const cardsHtml = posts.length
    ? `<div class="blog-grid">${posts
        .map(
          (p) => `
      <article class="blog-card reveal">
        <a href="/blog/${esc(p.slug)}" class="blog-card-img">
          <img src="${esc(p.cover || '/assets/img/team-lobby.jpg')}" alt="${esc(p.title)}" loading="lazy" />
        </a>
        <div class="blog-card-body">
          <span class="blog-date">${esc(fmtDate(p.publishedAt))}</span>
          <h2><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></h2>
          <p>${esc(p.summary)}</p>
          <a href="/blog/${esc(p.slug)}" class="text-link">Read article &rarr;</a>
        </div>
      </article>`
        )
        .join('')}</div>`
    : '<p class="empty-msg">No published articles yet. Check back soon.</p>';

  const content = `
    <section class="page-banner" style="background-image:url('${esc(bannerUrl)}')">
      <div class="page-banner-overlay"></div>
      <div class="container page-banner-inner">
        <span class="eyebrow">All Clean Knowledge Hub</span>
        <h1>Cleaning &amp; Hygiene Guides</h1>
        <p>Practical checklists, chemical tips, and commercial cleaning insights for Harare and Zimbabwe.</p>
      </div>
    </section>
    <section class="section">
      <div class="container">
        ${cardsHtml}
      </div>
    </section>`;

  const schema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'All Clean Blog',
    url: canonical,
    publisher: { '@type': 'Organization', name: 'All Clean (Pvt) Ltd', url: SITE_URL }
  });

  html = html
    .replace('<!--PAGE_TITLE-->', esc(title))
    .replace('<!--PAGE_DESC-->', esc(desc))
    .replace('<!--PAGE_CANONICAL-->', esc(canonical))
    .replace('<!--PAGE_OG_IMAGE-->', `${SITE_URL}${bannerUrl}`)
    .replace('<!--PAGE_SCHEMA-->', `<script type="application/ld+json">${schema}</script>`)
    .replace('<!--PAGE_CONTENT-->', content);

  return new Response(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=60' }
  });
}
