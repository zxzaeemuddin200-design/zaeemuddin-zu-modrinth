// Hash router. URLs look like  <site>/#/project/<slug>,  <site>/#/feedback.
// Hash routing needs no server rules, so the site works on GitHub Pages
// (including project sites served from a sub-folder), Netlify, Cloudflare
// Pages or any other static host.

let onChange = () => {};

/** Build the href for an in-app route, e.g. routeHref('/project/sodium'). */
export const routeHref = (path) => `#${path}`;

/**
 * Parse location.hash into a route.
 *   #/                      home
 *   #/projects, #/about     home, scrolled to that section
 *   #/project/<slug>        project details
 *   #/feedback[?project=x]  feedback form
 *   #/reports               public list of reports with like / dislike
 * Hashes that do not start with "#/" (for example "#app" from an in-page
 * anchor) are ignored so they never change the current view.
 */
export function parseRoute() {
  const hash = location.hash;
  if (hash === '' || hash === '#') return { name: 'home', query: new URLSearchParams() };
  if (!hash.startsWith('#/')) return { name: 'ignore', query: new URLSearchParams() };

  const [pathPart, queryPart = ''] = hash.slice(1).split('?');
  const query = new URLSearchParams(queryPart);
  const parts = pathPart.split('/').filter(Boolean);

  if (parts.length === 0) return { name: 'home', query };
  if (parts.length === 1 && (parts[0] === 'projects' || parts[0] === 'about')) return { name: 'home', anchor: parts[0], query };
  if (parts[0] === 'project' && parts.length === 2) return { name: 'project', slug: safeDecode(parts[1]), query };
  if (parts[0] === 'feedback' && parts.length === 1) return { name: 'feedback', query };
  if (parts[0] === 'reports' && parts.length === 1) return { name: 'reports', query };
  return { name: 'notfound', query };
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function initRouter(handler) {
  onChange = handler;
  window.addEventListener('hashchange', () => onChange());
  // Clicking a link to the hash you are already on fires no event; re-handle it
  // so section links such as "Projects" still scroll.
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#/"]');
    if (link && link.getAttribute('href') === location.hash) onChange();
  });
}
