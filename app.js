// ZU Projects — application entry point: header behaviour and routing.

import { initRouter, parseRoute } from './js/router.js';
import { clear } from './js/dom.js';
import { renderHome } from './js/views/home.js';
import { renderProject } from './js/views/project.js';
import { renderFeedback } from './js/views/feedback.js';
import { renderReports } from './js/views/reports.js';
import { renderNotFound } from './js/views/notfound.js';

const appRoot = document.getElementById('app');
let cleanup = null;
let currentKey = null;

function scrollToAnchor(anchor) {
  const target = anchor ? document.getElementById(anchor) : null;
  if (!target) return false;
  target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  return true;
}

function updateNavigation(route) {
  document.querySelectorAll('[data-nav]').forEach((link) => {
    if (link.dataset.nav === route.name) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  closeMenu();
}

function handleRoute() {
  const route = parseRoute();
  if (route.name === 'ignore') {
    if (currentKey !== null) return; // keep the current view
    route.name = 'home';
  }
  const key = `${route.name}:${route.slug || ''}:${route.name === 'feedback' ? route.query.toString() : ''}`;
  if (key === currentKey) {
    scrollToAnchor(route.anchor);
    return;
  }
  currentKey = key;
  if (cleanup) cleanup();
  clear(appRoot);

  const views = { home: renderHome, project: renderProject, feedback: renderFeedback, reports: renderReports, notfound: renderNotFound };
  cleanup = views[route.name](appRoot, route);
  updateNavigation(route);
  if (!scrollToAnchor(route.anchor)) window.scrollTo(0, 0);
}

// --- Mobile menu --------------------------------------------------------------
const menuButton = document.getElementById('menu-toggle');
const menu = document.getElementById('site-nav');

function closeMenu() {
  menu.classList.remove('is-open');
  menuButton.setAttribute('aria-expanded', 'false');
}
menuButton.addEventListener('click', () => {
  const open = menu.classList.toggle('is-open');
  menuButton.setAttribute('aria-expanded', String(open));
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menu.classList.contains('is-open')) {
    closeMenu();
    menuButton.focus();
  }
});

// Skip link: move focus without touching the hash (the hash is the router).
document.querySelector('.skip-link').addEventListener('click', (event) => {
  event.preventDefault();
  appRoot.focus();
  appRoot.scrollIntoView();
});

document.getElementById('year').textContent = String(new Date().getFullYear());

initRouter(handleRoute);
handleRoute();
