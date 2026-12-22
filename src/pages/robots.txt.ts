import type { APIRoute } from 'astro';
import { site } from '../data/site';
import { withBase } from '../utils/url';

export const GET: APIRoute = ({ site: domain }) =>
  new Response(site.ownerApproved ? `User-agent: *\nAllow: /\n\nSitemap: ${new URL(withBase('sitemap.xml'), domain).href}\n` : 'User-agent: *\nDisallow: /\n');
