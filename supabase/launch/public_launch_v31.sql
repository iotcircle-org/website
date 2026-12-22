-- IoT Circle V3.1 public launch. Apply only after operator authorization and public auth verification.
-- No data is deleted. Test entries are hidden; legacy accounts retain roles but re-accept the new policies.
begin;

alter table public.institutions add column published boolean not null default true;
drop policy institutions_read on public.institutions;
create policy institutions_read on public.institutions for select using(published or circle_private.is_admin());

-- Hide the seven identified prelaunch projects; allow legitimate authors to resubmit their repository.
update public.projects set published=false,example=true
 where (example and legacy_id in ('smart-environment-monitor','intelligent-grain-assessment','smart-agriculture-node','iotcircle-template-test'))
 or (not example and lower(data->>'title') in ('test smart iot weather monitoring system','test project','test iot project') and (data->>'project_url') ~ '^https://example[.](com|org|net)(/|$)');
update public.institutions set published=false where lower(name)='test university' and website ~ '^https://example[.](com|org|net)(/|$)';
update public.project_submissions set status='rejected',review_note='Fictional testing ended. Please submit a new real project under the updated policies.' where status='pending' and data->>'policy_version'='2026-12-19-v3';
update public.partner_applications set status='rejected',review_note='Fictional testing ended. Please submit a new real application under the updated policies.' where status='pending' and data->>'policy_version'='2026-12-19-v3';
drop index public.unique_project_repository;
create unique index unique_project_repository on public.projects(lower(rtrim(data->>'repository','/'))) where not example and data->>'repository' like 'https://%';

-- Private bucket: browser converts eligible photos to JPEG, maximum 2 MiB.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('iotcircle-project-covers','iotcircle-project-covers',false,2097152,array['image/jpeg']);

create or replace function circle_private.member() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p join auth.users u on u.id=p.id join public.policy_acceptances a on a.user_id=p.id and a.policy_version='2026-12-22-v3.1' where p.id=auth.uid() and not p.suspended and u.email_confirmed_at is not null)
$$;
create or replace function circle_private.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p join auth.users u on u.id=p.id where circle_private.member() and p.id=auth.uid() and p.role='admin' and not p.suspended and u.email_confirmed_at is not null)
$$;
-- Helpers stay in the non-exposed schema. Read only the stored object metadata.
create function circle_private.valid_cover(p_name text,p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
 select p_user is not null and p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.]jpg$'
 and exists(select 1 from storage.objects o where o.bucket_id='iotcircle-project-covers' and o.name=p_name and o.owner_id=p_user::text)
$$;
create function circle_private.cover_can_upload(p_name text) returns boolean language sql stable security definer set search_path='' as $$
 select circle_private.member() and p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.]jpg$'
 and (select count(*) from storage.objects where bucket_id='iotcircle-project-covers' and owner_id=auth.uid()::text and created_at>now()-interval '1 day')<10
$$;
create function circle_private.cover_can_read(p_name text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.projects where published and not example and data->>'cover_path'=p_name)
 or circle_private.is_admin()
 or (circle_private.member() and circle_private.valid_cover(p_name,auth.uid()))
$$;
create function circle_private.cover_can_delete(p_name text) returns boolean language sql stable security definer set search_path='' as $$
 select circle_private.member() and circle_private.valid_cover(p_name,auth.uid())
 and not exists(select 1 from public.project_submissions where data->>'cover_path'=p_name)
 and not exists(select 1 from public.projects where data->>'cover_path'=p_name)
$$;
revoke all on function circle_private.valid_cover(text,uuid),circle_private.cover_can_upload(text),circle_private.cover_can_read(text),circle_private.cover_can_delete(text) from public,anon,authenticated;
grant execute on function circle_private.cover_can_upload(text),circle_private.cover_can_delete(text) to authenticated;
grant execute on function circle_private.cover_can_read(text) to anon,authenticated;
create policy circle_covers_upload on storage.objects for insert to authenticated with check(bucket_id='iotcircle-project-covers' and owner_id=auth.uid()::text and circle_private.cover_can_upload(name));
create policy circle_covers_read on storage.objects for select to anon,authenticated using(bucket_id='iotcircle-project-covers' and circle_private.cover_can_read(name));
create policy circle_covers_delete_unattached on storage.objects for delete to authenticated using(bucket_id='iotcircle-project-covers' and circle_private.cover_can_delete(name));

create or replace function circle_private.save_profile_v31(p_name text,p_bio text,p_orcid text,p_accept boolean,p_version text) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then raise exception 'Verified email required.'; end if;
 if exists(select 1 from public.profiles where id=auth.uid() and suspended) then raise exception 'Account suspended.'; end if;
 if p_version is distinct from '2026-12-22-v3.1' or not coalesce(p_accept,false) or p_name is null or char_length(trim(p_name)) not between 2 and 100 or char_length(coalesce(p_bio,''))>500 or (coalesce(p_orcid,'')<>'' and p_orcid !~ '^https://orcid.org/[0-9]{4}-[0-9]{4}-[0-9]{4}-[0-9]{3}[0-9X]$') then raise exception 'Check profile and policy acceptance.'; end if;
 insert into public.profiles(id,display_name,bio,orcid) values(auth.uid(),trim(p_name),coalesce(p_bio,''),coalesce(p_orcid,'')) on conflict(id) do update set display_name=excluded.display_name,bio=excluded.bio,orcid=excluded.orcid;
 insert into public.policy_acceptances values(auth.uid(),'2026-12-22-v3.1',now()) on conflict do nothing;
end $$;
create or replace function circle_private.submit_project(p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$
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
 if p_data->>'permission' is distinct from 'yes' or p_data->>'repository_public' is distinct from 'yes' or p_data->>'template_completed' is distinct from 'yes' or p_data->>'terms' is distinct from 'yes' or p_data->>'rights' is distinct from 'yes' or p_data->>'policy_version' is distinct from '2026-12-22-v3.1' then raise exception 'All submission confirmations are required.'; end if;
 if exists(select 1 from public.project_submissions where user_id=auth.uid() and status='pending' and lower(rtrim(data->>'repository','/'))=lower(rtrim(p_data->>'repository','/'))) or exists(select 1 from public.projects where not example and lower(rtrim(data->>'repository','/'))=lower(rtrim(p_data->>'repository','/'))) then raise exception 'Repository already submitted or listed.'; end if;
 if (select count(*) from public.project_submissions where user_id=auth.uid() and created_at>now()-interval '1 day')>=10 then raise exception 'Daily submission limit reached.'; end if;
 if coalesce(p_data->>'cover_path','')<>'' then
  if p_data->>'cover_rights' is distinct from 'yes' or not circle_private.valid_cover(p_data->>'cover_path',auth.uid()) then raise exception 'Select a valid cover image and confirm permission to publish it.'; end if;
  if exists(select 1 from public.project_submissions where data->>'cover_path'=p_data->>'cover_path') then raise exception 'Cover image has already been submitted.'; end if;
 end if;
 -- Store contact and confirmations privately; public metadata is whitelisted on approval.
 insert into public.project_submissions(user_id,data) values(auth.uid(),p_data) returning id into v;
 insert into public.notifications(user_id,message) select id,'New project submission awaiting review.' from public.profiles where role='admin' and not suspended;
 return v;
end $$;
create or replace function circle_private.apply_partner(p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare k text; v uuid;
begin
 perform circle_private.require_member();
 if jsonb_typeof(p_data) is distinct from 'object' or length(p_data::text)>16000 then raise exception 'Invalid application.'; end if;
 foreach k in array array['name','country','website','description','coordinator','email','position','department','motivation'] loop
 if coalesce(trim(p_data->>k),'')='' then raise exception 'Missing field: %',k; end if; end loop;
 if not circle_private.https(p_data->>'website') or (coalesce(p_data->>'logo','')<>'' and not circle_private.https(p_data->>'logo')) or p_data->>'email' !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or p_data->>'terms' is distinct from 'yes' or p_data->>'authority' is distinct from 'yes' or p_data->>'policy_version' is distinct from '2026-12-22-v3.1' then raise exception 'Check official contact, website and confirmations.'; end if;
 if exists(select 1 from public.partner_applications where user_id=auth.uid() and status='pending') then raise exception 'You already have an application under review.'; end if;
 insert into public.partner_applications(user_id,data) values(auth.uid(),p_data) returning id into v;
 insert into public.notifications(user_id,message) select id,'New institutional application awaiting review.' from public.profiles where role='admin' and not suspended; return v;
end $$;
create or replace function circle_private.review_submission(p_id uuid,p_approve boolean,p_note text,p_institution uuid default null) returns void language plpgsql security definer set search_path='' as $$
declare s public.project_submissions%rowtype; new_id uuid; clean jsonb;
begin
 perform circle_private.require_admin();
 if p_approve is null then raise exception 'Decision required.'; end if;
 select * into s from public.project_submissions where id=p_id and status='pending' for update;
 if not found then raise exception 'No pending submission.'; end if;
 if p_approve then
  if s.data->>'policy_version' is distinct from '2026-12-22-v3.1' then raise exception 'Only current production submissions can be published.'; end if;
  if coalesce(s.data->>'cover_path','')<>'' and (s.data->>'cover_rights' is distinct from 'yes' or not circle_private.valid_cover(s.data->>'cover_path',s.user_id)) then raise exception 'Cover is not available or permission is missing.'; end if;
  select coalesce(jsonb_object_agg(key,value),'{}') into clean from jsonb_each(s.data) where key=any(array['title','student','authors','university','country','year','description','topics','domain','degree','programme','project_type','hardware','software','project_url','repository','demo','video_seconds','thesis','dataset','doi','orcid','resume','software_license','documentation_license','hardware_license','license_url','cover_path']);
  if p_institution is not null and not exists(select 1 from public.institutions where id=p_institution and published) then raise exception 'Select a published partner institution.'; end if;
  insert into public.projects(data,owner_id,institution_id) values(clean,s.user_id,p_institution) returning id into new_id;
  if s.user_id is not null then insert into public.project_authors values(new_id,s.user_id); end if;
 end if;
 update public.project_submissions set status=case when p_approve then 'approved' else 'rejected' end, review_note=left(coalesce(p_note,''),2000) where id=p_id;
 perform circle_private.notice(s.user_id,case when p_approve then 'Project approved: ' else 'Project needs revision: ' end || (s.data->>'title'));
 insert into public.audit_logs(actor,action,object_id,note) values(auth.uid(),case when p_approve then 'approve_project' else 'reject_project' end,p_id,left(coalesce(p_note,''),2000));
end $$;
create or replace function circle_private.review_partner(p_id uuid,p_approve boolean,p_note text) returns void language plpgsql security definer set search_path='' as $$
declare s public.partner_applications%rowtype; v uuid;
begin
 perform circle_private.require_admin();
 if p_approve is null then raise exception 'Decision required.'; end if;
 select * into s from public.partner_applications where id=p_id and status='pending' for update;
 if not found then raise exception 'No pending application.'; end if;
 if p_approve then
  if s.data->>'policy_version' is distinct from '2026-12-22-v3.1' then raise exception 'Only current production applications can be published.'; end if;
 if exists(select 1 from public.institutions where published and lower(name)=lower(s.data->>'name') and lower(country)=lower(s.data->>'country')) then raise exception 'Institution already listed.'; end if;
 insert into public.institutions(name,country,website,description,logo) values(s.data->>'name',s.data->>'country',s.data->>'website',s.data->>'description',coalesce(s.data->>'logo','')) returning id into v;
 if s.user_id is not null then insert into public.institution_members values(v,s.user_id); end if;
 end if;
 update public.partner_applications set status=case when p_approve then 'approved' else 'rejected' end,review_note=left(coalesce(p_note,''),2000) where id=p_id;
 perform circle_private.notice(s.user_id,case when p_approve then 'Partner application approved.' else 'Partner application declined; check review note.' end);
 insert into public.audit_logs(actor,action,object_id,note) values(auth.uid(),case when p_approve then 'approve_partner' else 'reject_partner' end,p_id,left(coalesce(p_note,''),2000));
end $$;
create or replace function circle_private.admin_project_visibility(p_project uuid,p_visible boolean,p_note text) returns void language plpgsql security definer set search_path='' as $$
begin
 perform circle_private.require_admin();
 update public.projects set published=p_visible where id=p_project and (not example or not p_visible);
 if not found then raise exception 'Project not found or an archived example cannot be published.'; end if;
 insert into public.audit_logs(actor,action,object_id,note) values(auth.uid(),'project_visibility',p_project,left(coalesce(p_note,''),2000));
end $$;
-- New onboarding endpoint explicitly records the version the user accepted.
revoke all on function circle_private.save_profile_v31(text,text,text,boolean,text) from public,anon,authenticated;
grant execute on function circle_private.save_profile_v31(text,text,text,boolean,text) to authenticated;
create function public.save_profile_v31(p_name text,p_bio text,p_orcid text,p_accept boolean,p_version text) returns void language sql security invoker set search_path='' as $$
 select circle_private.save_profile_v31($1,$2,$3,$4,$5)
$$;
revoke all on function public.save_profile_v31(text,text,text,boolean,text) from public,anon,authenticated;
grant execute on function public.save_profile_v31(text,text,text,boolean,text) to authenticated;
-- Old preview still loads but can no longer record acceptance or submit real information.
revoke execute on function public.save_profile(text,text,text,boolean),circle_private.save_profile(text,text,text,boolean) from authenticated;
notify pgrst,'reload schema';
commit;
