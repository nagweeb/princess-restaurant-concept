import type { APIRoute } from 'astro';
import { pages, site } from '../data/site';
import { withBase } from '../utils/url';

/** Written only once the owner has approved the site. */
export const getStaticPaths = () => (site.ownerApproved ? [{ params: { sitemap: 'sitemap' } }] : []);

export const GET: APIRoute = ({ site: domain }) => {
  const urls = pages.map((path) => `<url><loc>${new URL(withBase(path), domain).href}</loc></url>`).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, {
    headers: { 'Content-Type': 'application/xml' },
  });
};
