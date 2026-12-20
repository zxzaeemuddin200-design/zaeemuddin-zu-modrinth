-- ZU Projects: public "Reports" page + like / dislike votes.
-- Run this ONCE in the Supabase SQL Editor (after schema.sql).
--
-- What it does
--   * feedback.is_hidden      lets you hide a report from the public page (spam, rude text).
--   * feedback_votes          one vote per visitor per report. Locked: nobody can read or write it directly.
--   * get_public_feedback()   the ONLY way the public can read reports. It returns safe columns only:
--                             never contact_email, never name, never anything else.
--   * vote_feedback()         adds, changes or removes a vote and returns the new counts.
--                             Visitors are told apart by a hash of their IP address (not stored in clear).

alter table public.feedback add column if not exists is_hidden boolean not null default false;

create table if not exists public.feedback_votes (
  feedback_id bigint not null references public.feedback(id) on delete cascade,
  voter_key text not null,
  vote smallint not null check (vote in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (feedback_id, voter_key)
);
alter table public.feedback_votes enable row level security;
revoke all on public.feedback_votes from public, anon, authenticated;
grant all on public.feedback_votes to service_role;

-- Public list: safe columns + vote counts. Hidden reports are never returned.
create or replace function public.get_public_feedback(p_limit integer default 200)
returns table (
  id bigint,
  created_at timestamptz,
  project_slug text,
  project_title text,
  category text,
  title text,
  description text,
  status text,
  likes bigint,
  dislikes bigint
)
language sql stable security definer set search_path = '' as $$
  select f.id, f.created_at, f.project_slug, f.project_title, f.category, f.title, f.description, f.status,
         coalesce(sum((v.vote = 1)::int), 0)::bigint,
         coalesce(sum((v.vote = -1)::int), 0)::bigint
  from public.feedback f
  left join public.feedback_votes v on v.feedback_id = f.id
  where not f.is_hidden
  group by f.id
  order by f.created_at desc
  limit least(greatest(coalesce(p_limit, 200), 1), 500);
$$;
revoke all on function public.get_public_feedback(integer) from public;
grant execute on function public.get_public_feedback(integer) to anon, authenticated;

-- Vote: p_vote = 1 (like), -1 (dislike), 0 (remove my vote).
create or replace function public.vote_feedback(p_feedback_id bigint, p_vote smallint, p_client text default '')
returns table (likes bigint, dislikes bigint)
language plpgsql security definer set search_path = '' as $$
declare
  hdr json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  ip text := nullif(trim(coalesce(hdr->>'cf-connecting-ip', split_part(coalesce(hdr->>'x-forwarded-for', ''), ',', 1), '')), '');
  vkey text;
begin
  if p_vote is null or p_vote not in (-1, 0, 1) then
    raise exception 'invalid vote';
  end if;
  if not exists (select 1 from public.feedback f where f.id = p_feedback_id and not f.is_hidden) then
    raise exception 'report not found';
  end if;

  vkey := md5('zu-vote:' || coalesce(ip, left(coalesce(p_client, ''), 64)));
  if vkey = md5('zu-vote:') then
    raise exception 'cannot identify voter';
  end if;

  if p_vote = 0 then
    delete from public.feedback_votes v where v.feedback_id = p_feedback_id and v.voter_key = vkey;
  else
    insert into public.feedback_votes (feedback_id, voter_key, vote)
    values (p_feedback_id, vkey, p_vote)
    on conflict (feedback_id, voter_key) do update set vote = excluded.vote;
  end if;

  return query
    select coalesce(sum((v.vote = 1)::int), 0)::bigint, coalesce(sum((v.vote = -1)::int), 0)::bigint
    from public.feedback_votes v
    where v.feedback_id = p_feedback_id;
end;
$$;
revoke all on function public.vote_feedback(bigint, smallint, text) from public;
grant execute on function public.vote_feedback(bigint, smallint, text) to anon, authenticated;
