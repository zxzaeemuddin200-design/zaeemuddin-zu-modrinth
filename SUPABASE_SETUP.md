# ZU Projects — Supabase backend

Connected project: `ZU-Projects`

- Project ref: `tkmoxrhvnbluevuduffy`
- Region: Mumbai (`ap-south-1`)
- API URL: `https://tkmoxrhvnbluevuduffy.supabase.co`
- Public key: configured in `js/config.js` (publishable key; safe for browser use)

## Deployed components

- `public.feedback`: private feedback records, pending by default.
- `public.admins`: allow-list of administrator Auth user IDs.
- `public.is_admin()`: admin authorization check used by the dashboard.
- `private.feedback_rate_limits`: server-only rate-limit data.
- Edge Function `submit-feedback`: validates submissions, applies a per-IP limit (3 per 10 minutes), checks the honeypot and optional Turnstile, and inserts feedback using server credentials.

## Finish administrator setup

1. In Supabase Dashboard, open Authentication → Users and create/invite the email account you will use for the private dashboard. Do not share its password.
2. Copy that user's UUID.
3. In SQL Editor, run the following statement, replacing the UUID with the account you created:

```sql
insert into public.admins (user_id) values ('PASTE_AUTH_USER_UUID_HERE');
```

4. Visit `https://zxzaeemuddin200-design.github.io/zaeemuddin-zu-modrinth/admin.html` and sign in with that Auth account.

Only user IDs explicitly listed in `public.admins` can view or manage feedback. Do not make the `admins` table publicly writable.

## Optional Turnstile

The function currently works without CAPTCHA and uses a honeypot plus rate limiting. If you later configure Cloudflare Turnstile, set the public site key in `CONFIG.TURNSTILE_SITE_KEY` and add the private `TURNSTILE_SECRET` to Supabase Edge Function secrets. Never put the secret in website files.

## Security note

The private rate-limit table is in a non-exposed schema and has privileges revoked from `anon` and `authenticated`; only `service_role` can access it. Supabase's generic table advisor may still flag RLS as disabled on this private table. The remediation SQL it suggests is `ALTER TABLE private.feedback_rate_limits ENABLE ROW LEVEL SECURITY;`. Review before applying; no public policies should be added.
