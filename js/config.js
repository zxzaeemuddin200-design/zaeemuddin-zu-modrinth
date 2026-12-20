// ZU Projects — site configuration.
// Everything in this file is PUBLIC (it ships to the browser). Never put
// secret keys here. The Supabase *anon* key is designed to be public; the
// service-role key must only ever live in Supabase Edge Function secrets.

export const CONFIG = {
  // Modrinth creator whose public projects are displayed.
  CREATOR_USERNAME: 'zaeemuddin_ZU',

  SITE_NAME: 'ZU Projects',

  // Public URL of the deployed site, no trailing slash (used for Open Graph
  // URLs). Leave empty to detect it automatically. For a GitHub Pages project
  // site include the repository folder, e.g.
  // https://<user>.github.io/<repository>
  SITE_URL: '',

  MODRINTH_API: 'https://api.modrinth.com/v2',
  MODRINTH_SITE: 'https://modrinth.com',

  // How long fetched Modrinth data is reused before it is requested again.
  CACHE_TTL_MS: 10 * 60 * 1000,

  // --- Feedback backend (Supabase) -------------------------------------
  // Example: https://abcdefghijkl.supabase.co
  SUPABASE_URL: 'https://tkmoxrhvnbluevuduffy.supabase.co',
  // Public publishable key (safe to expose; database access is protected by RLS).
  SUPABASE_ANON_KEY: 'sb_publishable_H49xJHKl00CJ0Eh-GuiVKw_jz4taS6i',
  // Leave empty to use `${SUPABASE_URL}/functions/v1/submit-feedback`.
  FEEDBACK_ENDPOINT: '',

  // Optional Cloudflare Turnstile site key (extra spam protection).
  // If set, the Edge Function must also have TURNSTILE_SECRET configured.
  TURNSTILE_SITE_KEY: '',
};

export function feedbackEndpoint() {
  if (CONFIG.FEEDBACK_ENDPOINT) return CONFIG.FEEDBACK_ENDPOINT;
  if (CONFIG.SUPABASE_URL) return `${CONFIG.SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/submit-feedback`;
  return '';
}
