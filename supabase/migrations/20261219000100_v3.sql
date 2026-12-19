begin;
-- Fresh IoT Circle project only. This migration is deliberately not destructive.
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check (char_length(display_name) between 2 and 100),
 bio text not null default '' check (char_length(bio)<=500),
 orcid text not null default '',
 role text not null default 'member' check (role in ('member','admin')),
 suspended boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.policy_acceptances (
 user_id uuid references auth.users(id) on delete cascade,
 policy_version text not null, accepted_at timestamptz not null default now(),
 primary key(user_id,policy_version)
);
create table public.institutions (
 id uuid primary key default gen_random_uuid(), name text not null, country text not null,
 website text not null, description text not null, logo text not null default '',
 created_at timestamptz not null default now()
);
create table public.institution_members (
 institution_id uuid references public.institutions(id) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade, primary key(institution_id,user_id)
);
create table public.projects (
 id uuid primary key default gen_random_uuid(), legacy_id text unique, data jsonb not null,
 owner_id uuid references auth.users(id) on delete set null,
 institution_id uuid references public.institutions(id) on delete set null,
 published_at timestamptz not null default now(),
 published boolean not null default true,
 example boolean not null default false
);
create unique index unique_project_repository on public.projects(lower(rtrim(data->>'repository','/'))) where data->>'repository' like 'https://%';
create table public.project_authors (
 project_id uuid references public.projects(id) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade, primary key(project_id,user_id)
);
create table public.project_submissions (
 id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete set null,
 data jsonb not null, status text not null default 'pending' check(status in ('pending','approved','rejected')),
 review_note text not null default '', created_at timestamptz not null default now()
);
create unique index pending_repository_unique on public.project_submissions(lower(rtrim(data->>'repository','/'))) where status='pending';
create table public.partner_applications (
 id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete set null,
 data jsonb not null, status text not null default 'pending' check(status in ('pending','approved','rejected')),
 review_note text not null default '', created_at timestamptz not null default now()
);
create unique index partner_pending_unique on public.partner_applications(user_id) where status='pending';
create table public.ratings (
 project_id uuid references public.projects(id) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade,
 stars smallint not null check(stars between 1 and 5),
 criteria jsonb not null default '{}', updated_at timestamptz not null default now(),
 primary key(project_id,user_id)
);
create table public.comments (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.projects(id) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade, parent_id uuid references public.comments(id) on delete cascade,
 body text not null check(char_length(body) between 2 and 2000),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.appreciations (
 project_id uuid references public.projects(id) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade, primary key(project_id,user_id)
);
create table public.bookmarks (
 project_id uuid references public.projects(id) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade, primary key(project_id,user_id)
);
create table public.reports (
 id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete set null,
 project_id uuid not null references public.projects(id) on delete cascade,
 comment_id uuid references public.comments(id) on delete cascade,
 reason text not null check(char_length(reason) between 5 and 1000),
 status text not null default 'pending' check(status in ('pending','resolved','dismissed')), created_at timestamptz not null default now()
);
create table public.notifications (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 message text not null, seen boolean not null default false, created_at timestamptz not null default now()
);
create table public.audit_logs (
 id uuid primary key default gen_random_uuid(), actor uuid references auth.users(id) on delete set null,
 action text not null, object_id uuid not null, note text not null default '', created_at timestamptz not null default now()
);

-- Keep elevated helpers out of the exposed schema.
create schema if not exists circle_private;
revoke all on schema circle_private from public, anon, authenticated;
create function circle_private.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p join auth.users u on u.id=p.id where p.id=auth.uid() and p.role='admin' and not p.suspended and u.email_confirmed_at is not null)
$$;
create function circle_private.member() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p join auth.users u on u.id=p.id join public.policy_acceptances a on a.user_id=p.id and a.policy_version='2026-12-19-v3' where p.id=auth.uid() and not p.suspended and u.email_confirmed_at is not null)
$$;
create function circle_private.require_member() returns void language plpgsql security definer set search_path='' as $$
begin if not circle_private.member() then raise exception 'Sign in, verify your email and accept the current community policies.'; end if; end $$;
create function circle_private.require_admin() returns void language plpgsql security definer set search_path='' as $$
begin if not circle_private.is_admin() then raise exception 'Administrator permission required.'; end if; end $$;
create function circle_private.is_public(p uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.projects where id=p and published)
$$;
create function circle_private.require_project(p uuid) returns void language plpgsql security definer set search_path='' as $$
begin if not exists(select 1 from public.projects where id=p and published and not example) then raise exception 'This project is not open for community feedback.'; end if; end $$;
create function circle_private.coordinator(p uuid) returns boolean language sql stable security definer set search_path='' as $$
 select circle_private.member() and exists(select 1 from public.institution_members where institution_id=p and user_id=auth.uid())
$$;
create function circle_private.https(v text) returns boolean language sql immutable set search_path='' as $$ select coalesce(v ~ '^https://[^[:space:]<>/]+(/[^[:space:]<>]*)?$',false) $$;
create function circle_private.notice(p uuid, v text) returns void language sql security definer set search_path='' as $$
 insert into public.notifications(user_id,message) select p,v where p is not null
$$;
revoke all on all functions in schema circle_private from public, anon, authenticated;
-- Required only for RLS policy evaluation.
grant usage on schema circle_private to anon,authenticated;
grant execute on function circle_private.is_admin(),circle_private.is_public(uuid),circle_private.coordinator(uuid) to anon,authenticated;

do $$ declare t text; begin
 foreach t in array array['profiles','policy_acceptances','institutions','institution_members','projects','project_authors','project_submissions','partner_applications','ratings','comments','appreciations','bookmarks','reports','notifications','audit_logs'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public, anon, authenticated',t);
 end loop;
end $$;
grant select on public.institutions to anon,authenticated;
grant select(id,legacy_id,data,institution_id,published_at,published,example) on public.projects to anon,authenticated;
grant select on public.profiles,public.policy_acceptances,public.institution_members,public.project_authors,public.project_submissions,public.partner_applications,public.ratings,public.comments,public.appreciations,public.bookmarks,public.reports,public.notifications,public.audit_logs to authenticated;
create policy institutions_read on public.institutions for select using(true);
create policy projects_read on public.projects for select using(published or circle_private.is_admin());
create policy profile_read on public.profiles for select using(id=auth.uid() or circle_private.is_admin());
create policy accept_read on public.policy_acceptances for select using(user_id=auth.uid() or circle_private.is_admin());
create policy members_read on public.institution_members for select using(user_id=auth.uid() or circle_private.is_admin());
create policy authors_read on public.project_authors for select using(user_id=auth.uid() or circle_private.is_admin());
create policy submissions_read on public.project_submissions for select using(user_id=auth.uid() or circle_private.is_admin());
create policy partner_read on public.partner_applications for select using(user_id=auth.uid() or circle_private.is_admin());
create policy ratings_read on public.ratings for select using(user_id=auth.uid() or circle_private.is_admin());
create policy comments_read on public.comments for select using(user_id=auth.uid() or circle_private.is_admin());
create policy appreciations_read on public.appreciations for select using(user_id=auth.uid());
create policy bookmarks_read on public.bookmarks for select using(user_id=auth.uid());
create policy reports_read on public.reports for select using(user_id=auth.uid() or circle_private.is_admin());
create policy notifications_read on public.notifications for select using(user_id=auth.uid());
create policy audit_read on public.audit_logs for select using(circle_private.is_admin());

-- All writes use validated RPCs; no browser role has direct table write privileges.
create function public.save_profile(p_name text,p_bio text,p_orcid text,p_accept boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then raise exception 'Verified email required.'; end if;
 if exists(select 1 from public.profiles where id=auth.uid() and suspended) then raise exception 'Account suspended.'; end if;
 if not coalesce(p_accept,false) or p_name is null or char_length(trim(p_name)) not between 2 and 100 or char_length(coalesce(p_bio,''))>500 or (coalesce(p_orcid,'')<>'' and p_orcid !~ '^https://orcid.org/[0-9]{4}-[0-9]{4}-[0-9]{4}-[0-9]{3}[0-9X]$') then raise exception 'Check profile and policy acceptance.'; end if;
 insert into public.profiles(id,display_name,bio,orcid) values(auth.uid(),trim(p_name),coalesce(p_bio,''),coalesce(p_orcid,'')) on conflict(id) do update set display_name=excluded.display_name,bio=excluded.bio,orcid=excluded.orcid;
 insert into public.policy_acceptances values(auth.uid(),'2026-12-19-v3',now()) on conflict do nothing;
end $$;
create function public.submit_project(p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare k text; v uuid; clean jsonb;
begin
 perform circle_private.require_member();
 if jsonb_typeof(p_data) is distinct from 'object' or length(p_data::text)>24000 then raise exception 'Invalid project data.'; end if;
 foreach k in array array['title','student','university','country','year','description','topics','degree','project_type','domain','repository','project_url','demo','video_seconds','software_license','documentation_license','hardware_license','license_url'] loop
  if coalesce(trim(p_data->>k),'')='' then raise exception 'Missing field: %',k; end if;
 end loop;
 if length(p_data->>'title')>180 or length(p_data->>'description')>800 or (p_data->>'year') !~ '^[0-9]{4}$' or (p_data->>'year')::int not between 2000 and 2100 or (p_data->>'video_seconds') !~ '^[0-9]{3,6}$' or (p_data->>'video_seconds')::int<120 then raise exception 'Check title, description, year and video duration.'; end if;
 foreach k in array array['repository','project_url','demo','license_url','thesis','resume','doi','orcid','dataset'] loop
  if coalesce(p_data->>k,'')<>'' and not circle_private.https(p_data->>k) then raise exception 'Invalid HTTPS URL: %',k; end if;
 end loop;
 if p_data->>'software_license' not in ('MIT','Not applicable') or p_data->>'documentation_license'<>'CC-BY-4.0' or p_data->>'hardware_license' not in ('CERN-OHL-P-2.0','Not applicable') then raise exception 'Select the applicable attribution licenses.'; end if;
 if p_data->>'permission' is distinct from 'yes' or p_data->>'repository_public' is distinct from 'yes' or p_data->>'template_completed' is distinct from 'yes' or p_data->>'terms' is distinct from 'yes' or p_data->>'rights' is distinct from 'yes' or p_data->>'policy_version' is distinct from '2026-12-19-v3' then raise exception 'All submission confirmations are required.'; end if;
 if exists(select 1 from public.project_submissions where user_id=auth.uid() and status='pending' and lower(rtrim(data->>'repository','/'))=lower(rtrim(p_data->>'repository','/'))) or exists(select 1 from public.projects where lower(rtrim(data->>'repository','/'))=lower(rtrim(p_data->>'repository','/'))) then raise exception 'Repository already submitted or listed.'; end if;
 if (select count(*) from public.project_submissions where user_id=auth.uid() and created_at>now()-interval '1 day')>=10 then raise exception 'Daily submission limit reached.'; end if;
 -- Store contact and confirmations privately; public metadata is whitelisted on approval.
 insert into public.project_submissions(user_id,data) values(auth.uid(),p_data) returning id into v;
 insert into public.notifications(user_id,message) select id,'New project submission awaiting review.' from public.profiles where role='admin' and not suspended;
 return v;
end $$;
create function public.apply_partner(p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare k text; v uuid;
begin
 perform circle_private.require_member();
 if jsonb_typeof(p_data) is distinct from 'object' or length(p_data::text)>16000 then raise exception 'Invalid application.'; end if;
 foreach k in array array['name','country','website','description','coordinator','email','position','department','motivation'] loop
 if coalesce(trim(p_data->>k),'')='' then raise exception 'Missing field: %',k; end if; end loop;
 if not circle_private.https(p_data->>'website') or (coalesce(p_data->>'logo','')<>'' and not circle_private.https(p_data->>'logo')) or p_data->>'email' !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or p_data->>'terms' is distinct from 'yes' or p_data->>'authority' is distinct from 'yes' or p_data->>'policy_version' is distinct from '2026-12-19-v3' then raise exception 'Check official contact, website and confirmations.'; end if;
 if exists(select 1 from public.partner_applications where user_id=auth.uid() and status='pending') then raise exception 'You already have an application under review.'; end if;
 insert into public.partner_applications(user_id,data) values(auth.uid(),p_data) returning id into v;
 insert into public.notifications(user_id,message) select id,'New institutional application awaiting review.' from public.profiles where role='admin' and not suspended; return v;
end $$;
create function public.review_submission(p_id uuid,p_approve boolean,p_note text,p_institution uuid default null) returns void language plpgsql security definer set search_path='' as $$
declare s public.project_submissions%rowtype; new_id uuid; clean jsonb;
begin
 perform circle_private.require_admin();
 if p_approve is null then raise exception 'Decision required.'; end if;
 select * into s from public.project_submissions where id=p_id and status='pending' for update;
 if not found then raise exception 'No pending submission.'; end if;
 if p_approve then
  select coalesce(jsonb_object_agg(key,value),'{}') into clean from jsonb_each(s.data) where key=any(array['title','student','authors','university','country','year','description','topics','domain','degree','programme','project_type','hardware','software','project_url','repository','demo','video_seconds','thesis','dataset','doi','orcid','resume','software_license','documentation_license','hardware_license','license_url']);
  insert into public.projects(data,owner_id,institution_id) values(clean,s.user_id,p_institution) returning id into new_id;
  if s.user_id is not null then insert into public.project_authors values(new_id,s.user_id); end if;
 end if;
 update public.project_submissions set status=case when p_approve then 'approved' else 'rejected' end, review_note=left(coalesce(p_note,''),2000) where id=p_id;
 perform circle_private.notice(s.user_id,case when p_approve then 'Project approved: ' else 'Project needs revision: ' end || (s.data->>'title'));
 insert into public.audit_logs(actor,action,object_id,note) values(auth.uid(),case when p_approve then 'approve_project' else 'reject_project' end,p_id,left(coalesce(p_note,''),2000));
end $$;
create function public.review_partner(p_id uuid,p_approve boolean,p_note text) returns void language plpgsql security definer set search_path='' as $$
declare s public.partner_applications%rowtype; v uuid;
begin
 perform circle_private.require_admin();
 if p_approve is null then raise exception 'Decision required.'; end if;
 select * into s from public.partner_applications where id=p_id and status='pending' for update;
 if not found then raise exception 'No pending application.'; end if;
 if p_approve then
 if exists(select 1 from public.institutions where lower(name)=lower(s.data->>'name') and lower(country)=lower(s.data->>'country')) then raise exception 'Institution already listed.'; end if;
 insert into public.institutions(name,country,website,description,logo) values(s.data->>'name',s.data->>'country',s.data->>'website',s.data->>'description',coalesce(s.data->>'logo','')) returning id into v;
 if s.user_id is not null then insert into public.institution_members values(v,s.user_id); end if;
 end if;
 update public.partner_applications set status=case when p_approve then 'approved' else 'rejected' end,review_note=left(coalesce(p_note,''),2000) where id=p_id;
 perform circle_private.notice(s.user_id,case when p_approve then 'Partner application approved.' else 'Partner application declined; check review note.' end);
 insert into public.audit_logs(actor,action,object_id,note) values(auth.uid(),case when p_approve then 'approve_partner' else 'reject_partner' end,p_id,left(coalesce(p_note,''),2000));
end $$;
create function public.rate_project(p_project uuid,p_stars integer,p_criteria jsonb default '{}') returns void language plpgsql security definer set search_path='' as $$
declare k text; v jsonb;
begin
 perform circle_private.require_member(); perform circle_private.require_project(p_project);
 if exists(select 1 from public.project_authors where project_id=p_project and user_id=auth.uid()) or exists(select 1 from public.projects where id=p_project and owner_id=auth.uid()) then raise exception 'Authors cannot rate their own projects.'; end if;
 if p_stars is null or p_stars not between 1 and 5 or jsonb_typeof(p_criteria) is distinct from 'object' then raise exception 'Invalid rating.'; end if;
 for k,v in select key,value from jsonb_each(p_criteria) loop
 if k not in ('innovation','technical','documentation','reproducibility','relevance') or jsonb_typeof(v)<>'number' or v::text !~ '^[1-5]$' then raise exception 'Invalid criterion.'; end if; end loop;
 insert into public.ratings(project_id,user_id,stars,criteria) values(p_project,auth.uid(),p_stars::smallint,p_criteria) on conflict(project_id,user_id) do update set stars=excluded.stars,criteria=excluded.criteria,updated_at=now();
end $$;
create function public.remove_rating(p_project uuid) returns void language sql security definer set search_path='' as $$ delete from public.ratings where project_id=p_project and user_id=auth.uid() $$;
create function public.post_comment(p_project uuid,p_body text,p_parent uuid default null,p_edit uuid default null) returns uuid language plpgsql security definer set search_path='' as $$
declare v uuid;
begin
 perform circle_private.require_member(); perform circle_private.require_project(p_project);
 if char_length(trim(coalesce(p_body,''))) not between 2 and 2000 then raise exception 'Comment must be 2–2000 characters.'; end if;
 if p_edit is not null then
 update public.comments set body=trim(p_body),status='pending',updated_at=now() where id=p_edit and project_id=p_project and user_id=auth.uid() returning id into v;
 if not found then raise exception 'No editable comment.'; end if; return v;
 end if;
 if (select count(*) from public.comments where user_id=auth.uid() and created_at>now()-interval '1 hour')>=15 then raise exception 'Comment limit reached.'; end if;
 if p_parent is not null and not exists(select 1 from public.comments where id=p_parent and project_id=p_project and status='approved' and parent_id is null) then raise exception 'Reply to an approved top-level comment.'; end if;
 insert into public.comments(project_id,user_id,body,parent_id) values(p_project,auth.uid(),trim(p_body),p_parent) returning id into v;
 insert into public.notifications(user_id,message) select id,'New comment awaiting moderation.' from public.profiles where role='admin' and not suspended; return v;
end $$;
create function public.delete_comment(p_id uuid) returns void language sql security definer set search_path='' as $$ delete from public.comments where id=p_id and user_id=auth.uid() $$;
create function public.moderate_comment(p_id uuid,p_approve boolean,p_note text) returns void language plpgsql security definer set search_path='' as $$
declare c public.comments%rowtype;
begin perform circle_private.require_admin();
 update public.comments set status=case when p_approve then 'approved' else 'rejected' end where id=p_id returning * into c;
 if not found then raise exception 'Comment not found.'; end if;
 perform circle_private.notice(c.user_id,case when p_approve then 'Your comment was approved.' else 'Your comment was removed or declined.' end);
 if p_approve then perform circle_private.notice((select owner_id from public.projects where id=c.project_id and owner_id is distinct from c.user_id),'New comment on your project.'); end if;
 insert into public.audit_logs(actor,action,object_id,note) values(auth.uid(),case when p_approve then 'approve_comment' else 'reject_comment' end,p_id,left(coalesce(p_note,''),2000));
end $$;
create function public.set_reaction(p_project uuid,p_kind text,p_enabled boolean) returns void language plpgsql security definer set search_path='' as $$
begin perform circle_private.require_member(); perform circle_private.require_project(p_project);
 if p_kind='bookmark' then
 if p_enabled then insert into public.bookmarks values(p_project,auth.uid()) on conflict do nothing; else delete from public.bookmarks where project_id=p_project and user_id=auth.uid(); end if;
 elsif p_kind='appreciation' then
 if p_enabled then insert into public.appreciations values(p_project,auth.uid()) on conflict do nothing; else delete from public.appreciations where project_id=p_project and user_id=auth.uid(); end if;
 else raise exception 'Invalid reaction.'; end if;
end $$;
create function public.report_content(p_project uuid,p_reason text,p_comment uuid default null) returns void language plpgsql security definer set search_path='' as $$
begin perform circle_private.require_member(); perform circle_private.require_project(p_project);
 if p_comment is not null and not exists(select 1 from public.comments where id=p_comment and project_id=p_project and status='approved') then raise exception 'Invalid comment.'; end if;
 if (select count(*) from public.reports where user_id=auth.uid() and created_at>now()-interval '1 day')>=10 then raise exception 'Report limit reached.'; end if;
 insert into public.reports(user_id,project_id,comment_id,reason) values(auth.uid(),p_project,p_comment,trim(p_reason));
 insert into public.notifications(user_id,message) select id,'New community report awaiting review.' from public.profiles where role='admin' and not suspended;
end $$;
create function public.resolve_report(p_id uuid,p_dismiss boolean,p_note text) returns void language plpgsql security definer set search_path='' as $$
begin perform circle_private.require_admin();
 update public.reports set status=case when p_dismiss then 'dismissed' else 'resolved' end where id=p_id and status='pending';
 if not found then raise exception 'No pending report.'; end if;
 insert into public.audit_logs(actor,action,object_id,note) values(auth.uid(),'resolve_report',p_id,left(coalesce(p_note,''),2000));
end $$;
create function public.admin_project_visibility(p_project uuid,p_visible boolean,p_note text) returns void language plpgsql security definer set search_path='' as $$
begin perform circle_private.require_admin(); update public.projects set published=p_visible where id=p_project;
 if not found then raise exception 'Project not found.'; end if;
 insert into public.audit_logs(actor,action,object_id,note) values(auth.uid(),'project_visibility',p_project,left(coalesce(p_note,''),2000));
end $$;
create function public.admin_add_author(p_project uuid,p_user uuid) returns void language plpgsql security definer set search_path='' as $$
begin perform circle_private.require_admin(); insert into public.project_authors values(p_project,p_user) on conflict do nothing; delete from public.ratings where project_id=p_project and user_id=p_user; insert into public.audit_logs(actor,action,object_id) values(auth.uid(),'link_author',p_project); end $$;
create function public.admin_suspend(p_user uuid,p_suspend boolean) returns void language plpgsql security definer set search_path='' as $$
begin perform circle_private.require_admin(); if p_user=auth.uid() or exists(select 1 from public.profiles where id=p_user and role='admin') then raise exception 'Cannot suspend admin via this action.'; end if; update public.profiles set suspended=p_suspend where id=p_user; insert into public.audit_logs(actor,action,object_id) values(auth.uid(),'suspend_member',p_user); end $$;
create function public.mark_notifications_seen() returns void language sql security definer set search_path='' as $$ update public.notifications set seen=true where user_id=auth.uid() $$;
-- Public presentation APIs return only aggregate ratings and approved discussion; no emails or user UUIDs.
create function public.project_stats() returns table(project_id uuid,average numeric,rating_count bigint,likes bigint,comment_count bigint) language sql stable security definer set search_path='' as $$
 select p.id,(select round(avg(stars),1) from public.ratings where ratings.project_id=p.id),(select count(*) from public.ratings where ratings.project_id=p.id),(select count(*) from public.appreciations where appreciations.project_id=p.id),(select count(*) from public.comments where comments.project_id=p.id and status='approved' and (parent_id is null or exists(select 1 from public.comments parent where parent.id=comments.parent_id and parent.status='approved'))) from public.projects p where p.published
$$;
create function public.public_comments(p_project uuid) returns table(id uuid,parent_id uuid,body text,display_name text,created_at timestamptz) language sql stable security definer set search_path='' as $$
 select c.id,c.parent_id,c.body,coalesce(p.display_name,'Member'),c.created_at from public.comments c left join public.profiles p on p.id=c.user_id where c.project_id=p_project and c.status='approved' and circle_private.is_public(p_project) and (c.parent_id is null or exists(select 1 from public.comments parent where parent.id=c.parent_id and parent.status='approved')) order by c.created_at limit 500
$$;
create function public.coordinator_projects() returns table(id uuid,data jsonb,published boolean) language sql stable security definer set search_path='' as $$
 select p.id,p.data,p.published from public.projects p where circle_private.coordinator(p.institution_id) and p.published
$$;
-- Explicit RPC privileges prevent accidental exposure of SECURITY DEFINER functions.
do $$ declare f record; begin
 for f in select p.oid::regprocedure::text as signature,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname=any(array['save_profile','submit_project','apply_partner','review_submission','review_partner','rate_project','remove_rating','post_comment','delete_comment','moderate_comment','set_reaction','report_content','resolve_report','admin_project_visibility','admin_add_author','admin_suspend','mark_notifications_seen','project_stats','public_comments','coordinator_projects']) loop
 execute 'revoke all on function '||f.signature||' from public, anon, authenticated';
 execute 'grant execute on function '||f.signature||' to authenticated';
 if f.proname in ('project_stats','public_comments') then execute 'grant execute on function '||f.signature||' to anon'; end if;
 end loop;
end $$;
create index comments_project_idx on public.comments(project_id,status,created_at);
create index notifications_user_idx on public.notifications(user_id,seen);
create index submissions_user_idx on public.project_submissions(user_id,status);
commit;
