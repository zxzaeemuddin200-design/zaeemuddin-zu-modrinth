// Public "Reports" page: everyone can read the feedback people sent and vote
// with a like or dislike. Only safe fields are ever requested (title, details,
// project, category, status, date, vote counts). Email addresses and names are
// not exposed by the database function, so they can never appear here.

import { h, clear, icon } from '../dom.js';
import { CONFIG } from '../config.js';
import { setPageMeta } from '../seo.js';
import { routeHref } from '../router.js';
import { timeAgo, formatDate, formatNumber, titleCase } from '../format.js';
import { CATEGORIES } from './feedback.js';

const CATEGORY_LABELS = Object.fromEntries(CATEGORIES);
const STATUS_LABELS = { pending: 'Pending', reviewing: 'Reviewing', resolved: 'Resolved' };
const LONG_TEXT = 320;

// --- tiny helpers ------------------------------------------------------------
const baseUrl = () => (CONFIG.SUPABASE_URL || '').replace(/\/+$/, '');

function safeStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readVotes() {
  try {
    const parsed = JSON.parse(safeStorage()?.getItem('zu-report-votes') || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveVotes(votes) {
  try {
    safeStorage()?.setItem('zu-report-votes', JSON.stringify(votes));
  } catch {
    // Votes still work for this visit; they just are not remembered.
  }
}

function clientId() {
  const storage = safeStorage();
  try {
    let id = storage?.getItem('zu-client-id');
    if (!id) {
      id = crypto.randomUUID ? crypto.randomUUID() : `c${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
      storage?.setItem('zu-client-id', id);
    }
    return id;
  } catch {
    return `s${Math.random().toString(36).slice(2)}`;
  }
}

async function rpc(name, body) {
  const response = await fetch(`${baseUrl()}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: CONFIG.SUPABASE_ANON_KEY },
    body: JSON.stringify(body),
  });
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    // handled by status below
  }
  if (!response.ok) {
    const error = new Error((payload && payload.message) || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return payload;
}

// --- view --------------------------------------------------------------------
export function renderReports(root) {
  let active = true;
  const configured = Boolean(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);
  let rows = [];
  const myVotes = readVotes();
  const filters = { query: '', category: 'all', sort: 'new' };

  setPageMeta({ title: 'Reports', description: 'Bug reports, ideas and feedback sent by players. Vote with a like or dislike.', path: '/reports' });

  const search = h('input', { id: 'report-search', class: 'input', type: 'search', placeholder: 'Search reports…', 'aria-label': 'Search reports' });
  const category = h('select', { id: 'report-category', class: 'input', 'aria-label': 'Filter by category' }, [h('option', { value: 'all', text: 'All categories' }), ...CATEGORIES.map(([value, label]) => h('option', { value, text: label }))]);
  const sort = h('select', { id: 'report-sort', class: 'input', 'aria-label': 'Sort reports' }, [
    h('option', { value: 'new', text: 'Newest first' }),
    h('option', { value: 'liked', text: 'Most liked' }),
    h('option', { value: 'disliked', text: 'Most disliked' }),
  ]);
  const count = h('p', { class: 'result-count', role: 'status', 'aria-live': 'polite' });
  const list = h('ul', { class: 'report-list' });
  const tools = h('div', { class: 'report-tools' }, search, category, sort);

  root.append(
    h('nav', { class: 'breadcrumb', 'aria-label': 'Breadcrumb' }, h('a', { href: routeHref('/') }, icon('back'), 'Home')),
    h('header', { class: 'page-head' },
      h('h1', { tabindex: '-1', text: 'Reports' }),
      h('p', { class: 'lead', text: 'Bug reports, ideas and feedback from players. Vote with 👍 or 👎 to show what matters most. Email addresses and names are never shown here.' }),
      h('div', { class: 'btn-row' }, h('a', { class: 'btn btn--primary', href: routeHref('/feedback') }, icon('bug'), 'Send a report')),
    ),
  );

  if (!configured) {
    root.append(h('p', { class: 'notice is-warning', role: 'status' }, icon('alert'), 'Reports are not connected on this deployment yet. See SUPABASE_SETUP.md to turn them on.'));
    return () => { active = false; };
  }

  root.append(tools, count, list);

  function showMessage(node) {
    clear(list);
    list.append(h('li', { class: 'state' }, node));
  }

  function showLoading() {
    clear(list);
    for (let i = 0; i < 3; i += 1) list.append(h('li', { class: 'report report--skeleton', 'aria-hidden': 'true' }, h('div', { class: 'sk sk--title' }), h('div', { class: 'sk sk--line' }), h('div', { class: 'sk sk--line' })));
    count.textContent = 'Loading reports…';
  }

  function visibleRows() {
    const query = filters.query.toLowerCase();
    const result = rows.filter((row) => {
      if (filters.category !== 'all' && row.category !== filters.category) return false;
      if (!query) return true;
      return `${row.title} ${row.description} ${row.project_title}`.toLowerCase().includes(query);
    });
    const byDate = (a, b) => new Date(b.created_at) - new Date(a.created_at);
    if (filters.sort === 'liked') result.sort((a, b) => b.likes - a.likes || byDate(a, b));
    else if (filters.sort === 'disliked') result.sort((a, b) => b.dislikes - a.dislikes || byDate(a, b));
    else result.sort(byDate);
    return result;
  }

  function reportCard(row) {
    const long = row.description.length > LONG_TEXT;
    let expanded = false;
    const body = h('p', { class: `report__body${long ? ' is-clamped' : ''}`, text: row.description });
    const more = long
      ? h('button', { class: 'link-button', type: 'button', 'aria-expanded': 'false', onclick: () => {
          expanded = !expanded;
          body.classList.toggle('is-clamped', !expanded);
          more.textContent = expanded ? 'Show less' : 'Read more';
          more.setAttribute('aria-expanded', String(expanded));
        } }, 'Read more')
      : null;

    const error = h('p', { class: 'form-status is-error report__error', role: 'alert' });
    const likeCount = h('span', { class: 'vote__count', text: formatNumber(row.likes) });
    const dislikeCount = h('span', { class: 'vote__count', text: formatNumber(row.dislikes) });
    const like = h('button', { class: 'vote', type: 'button', 'data-vote': 'like' }, icon('thumbUp'), likeCount);
    const dislike = h('button', { class: 'vote vote--down', type: 'button', 'data-vote': 'dislike' }, icon('thumbDown'), dislikeCount);

    function paint() {
      const mine = myVotes[row.id] || 0;
      like.setAttribute('aria-pressed', String(mine === 1));
      dislike.setAttribute('aria-pressed', String(mine === -1));
      like.setAttribute('aria-label', `Like this report. ${row.likes} likes`);
      dislike.setAttribute('aria-label', `Dislike this report. ${row.dislikes} dislikes`);
      likeCount.textContent = formatNumber(row.likes);
      dislikeCount.textContent = formatNumber(row.dislikes);
    }

    async function cast(value) {
      const mine = myVotes[row.id] || 0;
      const next = mine === value ? 0 : value; // clicking your vote again removes it
      error.textContent = '';
      like.disabled = true;
      dislike.disabled = true;
      try {
        const result = await rpc('vote_feedback', { p_feedback_id: row.id, p_vote: next, p_client: clientId() });
        const counts = Array.isArray(result) ? result[0] : result;
        if (counts) {
          row.likes = Number(counts.likes) || 0;
          row.dislikes = Number(counts.dislikes) || 0;
        }
        if (next === 0) delete myVotes[row.id];
        else myVotes[row.id] = next;
        saveVotes(myVotes);
      } catch (failure) {
        error.textContent = failure.status === 400 ? 'This report is no longer available.' : 'Could not save your vote. Please try again.';
      }
      like.disabled = false;
      dislike.disabled = false;
      if (active) paint();
    }
    like.addEventListener('click', () => cast(1));
    dislike.addEventListener('click', () => cast(-1));
    paint();

    return h('li', { class: 'report', dataset: { id: String(row.id) } },
      h('div', { class: 'report__top' },
        h('span', { class: 'tag', text: CATEGORY_LABELS[row.category] || titleCase(row.category) }),
        h('span', { class: `tag tag--status tag--${row.status}`, text: STATUS_LABELS[row.status] || titleCase(row.status) }),
        h('span', { class: 'report__meta' }, h('time', { datetime: row.created_at, title: formatDate(row.created_at), text: timeAgo(row.created_at) }))),
      h('h2', { class: 'report__title', text: row.title }),
      row.project_title ? h('p', { class: 'report__project', text: `Project: ${row.project_title}` }) : null,
      body,
      more,
      h('div', { class: 'report__votes', role: 'group', 'aria-label': 'Vote on this report' }, like, dislike),
      error,
    );
  }

  function paintList() {
    const visible = visibleRows();
    count.textContent = rows.length ? `Showing ${visible.length} of ${rows.length} reports` : '';
    clear(list);
    if (!rows.length) {
      showMessage([icon('bug', 'icon icon--lg'), h('h2', { text: 'No reports yet' }), h('p', { text: 'Be the first to send one.' }), h('a', { class: 'btn btn--primary', href: routeHref('/feedback') }, 'Send a report')]);
      return;
    }
    if (!visible.length) {
      showMessage([icon('search', 'icon icon--lg'), h('h2', { text: 'No reports match' }), h('p', { text: 'Try a different search or category.' })]);
      return;
    }
    for (const row of visible) list.append(reportCard(row));
  }

  async function load() {
    showLoading();
    try {
      const data = await rpc('get_public_feedback', { p_limit: 200 });
      if (!active) return;
      rows = (Array.isArray(data) ? data : []).map((row) => ({
        id: row.id,
        created_at: row.created_at,
        project_slug: String(row.project_slug || ''),
        project_title: String(row.project_title || ''),
        category: String(row.category || 'other'),
        title: String(row.title || ''),
        description: String(row.description || ''),
        status: String(row.status || 'pending'),
        likes: Number(row.likes) || 0,
        dislikes: Number(row.dislikes) || 0,
      }));
      paintList();
    } catch {
      if (!active) return;
      count.textContent = '';
      showMessage([icon('alert', 'icon icon--lg'), h('h2', { text: 'Could not load reports' }), h('p', { text: 'The reports service did not answer. Check your connection and try again.' }), h('button', { class: 'btn btn--primary', type: 'button', onclick: load }, icon('refresh'), 'Try again')]);
      list.firstChild.classList.add('state--error');
    }
  }

  search.addEventListener('input', () => { filters.query = search.value.trim(); paintList(); });
  category.addEventListener('change', () => { filters.category = category.value; paintList(); });
  sort.addEventListener('change', () => { filters.sort = sort.value; paintList(); });

  load();
  return () => { active = false; };
}
