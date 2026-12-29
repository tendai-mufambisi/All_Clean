import { DEFAULT_POSTS, SITE_URL } from '../_lib/defaults.js';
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

export async function onRequestGet({ env, request, params }) {
  const slug = String(params.slug || '').trim();
  const [tplRes, savedPost, savedIndex] = await Promise.all([
    env.ASSETS.fetch(new URL('/blog-template.html', request.url)),
    readJson(env.MEDIA, `blog/posts/${slug}.json`, null),
    readJson(env.MEDIA, 'blog/index.json', null)
  ]);

  const post = savedPost || DEFAULT_POSTS.find((p) => p.slug === slug);
  if (!post || post.status !== 'published') {
    const notFoundRes = await env.ASSETS.fetch(new URL('/404.html', request.url));
    return new Response(notFoundRes.body, { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }

  let html = await tplRes.text();
  const allPosts = (Array.isArray(savedIndex) && savedIndex.length > 0 ? savedIndex : DEFAULT_POSTS)
    .filter((p) => p.status === 'published' && p.slug !== slug)
    .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0))
    .slice(0, 3);

  const canonical = `${SITE_URL}/blog/${post.slug}`;
  const coverUrl = post.cover || '/assets/img/team-lobby.jpg';
  const fullCover = coverUrl.startsWith('http') ? coverUrl : `${SITE_URL}${coverUrl}`;

  const moreHtml = allPosts.length
    ? `<section class="section section-light">
        <div class="container">
          <div class="section-head">
            <span class="eyebrow">Keep Reading</span>
            <h2>More articles</h2>
          </div>
          <div class="blog-grid">${allPosts
            .map(
              (p) => `
            <article class="blog-card">
              <a href="/blog/${esc(p.slug)}" class="blog-card-img">
                <img src="${esc(p.cover || '/assets/img/team-lobby.jpg')}" alt="${esc(p.title)}" loading="lazy" />
              </a>
              <div class="blog-card-body">
                <span class="blog-date">${esc(fmtDate(p.publishedAt))}</span>
                <h3><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></h3>
                <p>${esc(p.summary)}</p>
                <a href="/blog/${esc(p.slug)}" class="text-link">Read article &rarr;</a>
              </div>
            </article>`
            )
            .join('')}</div>
        </div>
      </section>`
    : '';

  const content = `
    <section class="page-banner" style="background-image:url('${esc(coverUrl)}')">
      <div class="page-banner-overlay"></div>
      <div class="container page-banner-inner">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a> <span>/</span> <a href="/blog">Blog</a> <span>/</span> <span>${esc(post.title)}</span>
        </nav>
        <h1>${esc(post.title)}</h1>
        <p class="article-meta">By ${esc(post.author || 'All Clean Team')} &bull; ${esc(fmtDate(post.publishedAt))}</p>
      </div>
    </section>
    <section class="section">
      <div class="container article-layout">
        <article class="article-body">
          ${post.body}
        </article>
        <aside class="article-sidebar">
          <div class="sticky-wa-box">
            <span class="eyebrow">Need Help in Harare?</span>
            <h3>Talk to All Clean on WhatsApp</h3>
            <p>Get a fast quote for commercial cleaning, concentrated detergents, PPE, or fumigation anywhere in Zimbabwe.</p>
            <a class="btn btn-whatsapp btn-block" href="https://wa.me/263786890345?text=${encodeURIComponent(`Hi All Clean, I just read "${post.title}" and would like a quote.`)}" target="_blank" rel="noopener">
              Chat on WhatsApp
            </a>
            <div class="sticky-wa-contact">
              <div><strong>Call:</strong> +263 786 890 345</div>
              <div><strong>Email:</strong> sales@allclean.co.zw</div>
              <div><strong>Visit:</strong> Unit 32m, Bluffhill Industrial Park, Harare</div>
            </div>
          </div>
        </aside>
      </div>
    </section>
    ${moreHtml}`;

  const blogPosting = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.summary,
    image: fullCover,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt || post.publishedAt,
    author: { '@type': 'Organization', name: 'All Clean (Pvt) Ltd' },
    publisher: {
      '@type': 'Organization',
      name: 'All Clean (Pvt) Ltd',
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/assets/img/logo.jpg` }
    },
    mainEntityOfPage: canonical
  };

  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_URL}/blog` },
      { '@type': 'ListItem', position: 3, name: post.title, item: canonical }
    ]
  };

  html = html
    .replace('<!--PAGE_TITLE-->', esc(`${post.title} | All Clean Harare`))
    .replace('<!--PAGE_DESC-->', esc(post.summary))
    .replace('<!--PAGE_CANONICAL-->', esc(canonical))
    .replace('<!--PAGE_OG_IMAGE-->', esc(fullCover))
    .replace(
      '<!--PAGE_SCHEMA-->',
      `<script type="application/ld+json">${JSON.stringify(blogPosting)}</script>\n<script type="application/ld+json">${JSON.stringify(breadcrumb)}</script>`
    )
    .replace('<!--PAGE_CONTENT-->', content);

  return new Response(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=60' }
  });
}
