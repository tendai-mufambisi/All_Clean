import { DEFAULT_MEDIA, DEFAULT_FAQS, DEFAULT_SERVICES, DEFAULT_POSTS } from '../_lib/defaults.js';
import { readJson } from '../_lib/r2.js';
import { jsonResponse } from '../_lib/auth.js';

export async function onRequestGet({ env }) {
  const [savedMedia, savedFaqs, savedServices, savedIndex] = await Promise.all([
    readJson(env.MEDIA, 'site/media.json', {}),
    readJson(env.MEDIA, 'site/faq.json', null),
    readJson(env.MEDIA, 'site/services.json', null),
    readJson(env.MEDIA, 'blog/index.json', null)
  ]);

  const media = {};
  for (const [slot, def] of Object.entries(DEFAULT_MEDIA)) {
    media[slot] = {
      label: def.label,
      url: savedMedia?.[slot]?.url || def.url,
      custom: Boolean(savedMedia?.[slot]?.url)
    };
  }

  const faqs = Array.isArray(savedFaqs) && savedFaqs.length > 0 ? savedFaqs : DEFAULT_FAQS;
  const services = Array.isArray(savedServices) && savedServices.length > 0 ? savedServices : DEFAULT_SERVICES;

  const allPosts = Array.isArray(savedIndex) && savedIndex.length > 0
    ? savedIndex
    : DEFAULT_POSTS.map(({ slug, title, summary, cover, status, publishedAt, author }) => ({
        slug, title, summary, cover, status, publishedAt, author
      }));

  const posts = allPosts
    .filter((p) => p.status === 'published')
    .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));

  return jsonResponse({ media, faqs, services, posts });
}
