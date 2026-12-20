import { CONFIG } from './config.js';

const DEFAULT_DESCRIPTION =
  'Mods, modpacks and packs for Minecraft by zaeemuddin_ZU. Live project data, release history and downloads from Modrinth.';

// Public base URL of the site, no trailing slash. Works from the domain root
// and from a sub-folder (GitHub Pages project sites) without configuration.
function siteBase() {
  if (CONFIG.SITE_URL) return CONFIG.SITE_URL.replace(/\/+$/, '');
  return `${location.origin}${location.pathname.replace(/[^/]*$/, '')}`.replace(/\/+$/, '');
}

function setMeta(selector, attribute, value) {
  const element = document.head.querySelector(selector);
  if (element) element.setAttribute(attribute, value);
}

// `path` is an in-app route such as "/project/<slug>". Pages use hash URLs,
// so search engines treat the site root as the canonical address.
export function setPageMeta({ title, description = DEFAULT_DESCRIPTION, path = '/', image = '', noindex = false }) {
  const base = siteBase();
  const fullTitle = title ? `${title} · ${CONFIG.SITE_NAME}` : `${CONFIG.SITE_NAME} — Minecraft mods, modpacks and packs`;
  const pageUrl = path === '/' ? `${base}/` : `${base}/#${path}`;
  const cleanDescription = description.replace(/\s+/g, ' ').trim().slice(0, 200);
  const imageUrl = image || `${base}/og-image.png`;

  document.title = fullTitle;
  setMeta('meta[name="description"]', 'content', cleanDescription);
  setMeta('link[rel="canonical"]', 'href', `${base}/`);
  setMeta('meta[property="og:title"]', 'content', fullTitle);
  setMeta('meta[property="og:description"]', 'content', cleanDescription);
  setMeta('meta[property="og:url"]', 'content', pageUrl);
  setMeta('meta[property="og:image"]', 'content', imageUrl);
  setMeta('meta[name="twitter:title"]', 'content', fullTitle);
  setMeta('meta[name="twitter:description"]', 'content', cleanDescription);
  setMeta('meta[name="twitter:image"]', 'content', imageUrl);
  setMeta('meta[name="robots"]', 'content', noindex ? 'noindex' : 'index, follow');
}
