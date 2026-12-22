/** Prefixes a site path with the folder the site is served from. */
export const withBase = (path = '') => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path}`;
