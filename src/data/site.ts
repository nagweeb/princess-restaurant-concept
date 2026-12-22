/**
 * Stays false until the owner approves the site. While false, every page tells
 * search engines not to index it.
 */
export const site = { ownerApproved: false } as const;

export const links = {
  menu: { label: 'Menu', path: 'menu/' },
  story: { label: 'Our Story', path: 'our-story/' },
  catering: { label: 'Catering', path: 'catering/' },
  visit: { label: 'Visit Us', path: 'visit/' },
} as const;

export const navigation = [links.menu, links.story, links.catering, links.visit];

/** Every page a search engine may list once the site is approved. */
export const pages = ['', ...navigation.map(({ path }) => path), 'privacy/'];
