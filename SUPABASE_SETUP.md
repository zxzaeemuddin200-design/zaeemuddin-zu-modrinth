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


## Public Reports page (likes and dislikes)

The site has a **Reports** page (`#/reports`) where everyone can read the feedback people sent and vote with a like or a dislike.

**Privacy.** The public can only call two database functions: `get_public_feedback()` and `vote_feedback()`. The list returns title, details, project, category, status, date and vote counts. It never returns the email address or the name. The `feedback` table itself is still readable by admins only.

**Turn it on (once):** open Supabase, go to **SQL Editor → New query**, paste the whole of `supabase/public_reports.sql`, and click **Run**. It is safe to run twice.

**Votes.** One vote per visitor per report. A visitor is told apart by a hash of their IP address (the address itself is not stored). Clicking the same button again removes the vote; clicking the other button switches it. People who share one internet connection share one vote.

**Moderation.** Open a report in `admin.html` and use **Hide from public page** to remove spam or rude text from the Reports page. The report stays in your dashboard. **Show on public page** brings it back. Deleting a report also deletes its votes.

**Limits.** The page shows the newest 200 reports. Votes are anonymous and not login-protected, so a determined person with many IP addresses could still push the counts; treat them as a rough signal.
