// @ts-check
import { defineConfig } from 'astro/config';

/** SITE_URL is the domain, BASE_PATH the folder the site is served from. */
export default defineConfig({
  site: process.env.SITE_URL || 'https://example.com',
  base: process.env.BASE_PATH || '/princess-restaurant-concept',
  trailingSlash: 'always',
  build: { inlineStylesheets: 'always' },
  // Keeps a PostCSS config in a parent folder from being picked up.
  vite: { css: { postcss: { plugins: [] } } },
});
