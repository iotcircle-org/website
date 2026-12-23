-- Website v3.2. Keep the legacy demo column in JSON for older clients.
create table circle_private.discussion_settings(
 singleton boolean primary key default true check(singleton),
 auto_publish boolean not null default false
);
insert into circle_private.discussion_settings default values;
revoke all on circle_private.discussion_settings from public, anon, authenticated;
create function circle_private.manage_directory(op text, target uuid, params jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare enabled boolean; partner public.institutions%rowtype;
begin
 perform circle_private.require_admin();
 if op='read_mode' then return (select auto_publish from circle_private.discussion_settings); end if;
 if op='set_mode' then
  enabled:=(params->>'enabled')::boolean;
  update circle_private.discussion_settings set auto_publish=enabled;
 elsif op='delete_comment' then
  delete from public.comments where id=target;
  if not found then raise exception 'Comment no longer exists.'; end if;
 elsif op='save_partner' then
  select * into strict partner from public.institutions where id=target for update;
  partner.name:=trim(params->>'name'); partner.country:=trim(params->>'country');
  partner.website:=trim(params->>'website'); partner.description:=trim(params->>'description');
  partner.logo:=trim(coalesce(params->>'logo','')); enabled:=(params->>'published')::boolean;
  if enabled is null or length(partner.name) not between 2 and 200 or length(partner.country) not between 2 and 100 or
    length(partner.description) not between 1 and 3000 or not circle_private.https(partner.website) or
    (partner.logo<>'' and not circle_private.https(partner.logo)) then raise exception 'Check name, country, description and HTTPS links.'; end if;
  if enabled and exists(select from public.institutions i where i.id<>target and i.published and lower(i.name)=lower(partner.name) and lower(i.country)=lower(partner.country)) then raise exception 'Partner already listed.';end if;
  update public.institutions set name=partner.name,country=partner.country,website=partner.website,description=partner.description,logo=partner.logo,published=enabled where id=target;
 else raise exception 'Unknown action.'; end if;
 insert into public.audit_logs(actor,action,object_id,note) values(auth.uid(),op,coalesce(target,auth.uid()),coalesce('Enabled: '||enabled,'Removed comment thread'));
 return true;
end $$;
create function public.manage_directory(op text,target uuid default null,params jsonb default '{}')
returns boolean language sql security invoker set search_path='' as $$select circle_private.manage_directory($1,$2,$3)$$;
revoke execute on function public.manage_directory(text,uuid,jsonb),circle_private.manage_directory(text,uuid,jsonb) from public,anon;
grant execute on function public.manage_directory(text,uuid,jsonb),circle_private.manage_directory(text,uuid,jsonb) to authenticated;
CREATE OR REPLACE FUNCTION circle_private.post_comment(p_project uuid, p_body text, p_parent uuid DEFAULT NULL::uuid, p_edit uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v uuid; auto_ok boolean:=(select auto_publish from circle_private.discussion_settings);
begin
 perform circle_private.require_member(); perform circle_private.require_project(p_project);
 if char_length(trim(coalesce(p_body,''))) not between 2 and 2000 then raise exception 'Comment must be 2–2000 characters.'; end if;
 if p_edit is not null then
 update public.comments set body=trim(p_body),status='pending',updated_at=now() where id=p_edit and project_id=p_project and user_id=auth.uid() returning id into v;
 if not found then raise exception 'No editable comment.'; end if;
 else
 if (select count(*) from public.comments where user_id=auth.uid() and created_at>now()-interval '1 hour')>=15 then raise exception 'Comment limit reached.'; end if;
 if p_parent is not null and not exists(select 1 from public.comments where id=p_parent and project_id=p_project and status='approved' and parent_id is null) then raise exception 'Reply to an approved top-level comment.'; end if;
 insert into public.comments(project_id,user_id,body,parent_id) values(p_project,auth.uid(),trim(p_body),p_parent) returning id into v;
 end if;
 if auto_ok and p_edit is null then
  update public.comments set status='approved' where id=v;
  perform circle_private.notice((select owner_id from public.projects where id=p_project and owner_id<>auth.uid()),'A comment was published on your project.');
  return v;
 end if;
 insert into public.notifications(user_id,message) select id,'New comment awaiting moderation.' from public.profiles where role='admin' and not suspended; return v;
end $function$
;
CREATE OR REPLACE FUNCTION circle_private.submit_project(p_data jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare k text; v uuid; clean jsonb; members jsonb:=p_data->'teammates'; t jsonb; addr text; who uuid; pos int:=0; emails text[]:='{}';
begin
 perform circle_private.require_member();
 if jsonb_typeof(p_data) is distinct from 'object' or length(p_data::text)>24000 then raise exception 'Invalid project data.'; end if;
 foreach k in array array['title','student','university','country','year','description','topics','degree','project_type','domain','repository','project_url','demo','video_seconds','software_license','documentation_license','hardware_license','license_url'] loop
  if coalesce(trim(p_data->>k),'')='' then raise exception 'Missing field: %',k; end if;
 end loop;
 if length(p_data->>'title')>180 or length(p_data->>'description')>800 or (p_data->>'year') !~ '^[0-9]{4}$' or (p_data->>'year')::int not between 2000 and 2100 or (p_data->>'video_seconds') !~ '^[0-9]{3,6}$' or (p_data->>'video_seconds')::int<120 then raise exception 'Check title, description, year and video duration.'; end if;
 foreach k in array array['repository','project_url','demo','live_demo','license_url','thesis','resume','doi','orcid','dataset'] loop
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
 if coalesce(p_data->>'authors','')<>'' then raise exception 'Refresh the submission form and select Group to add teammates.'; end if;
 p_data:=p_data-array['authors','team','team_pending','teammates','team_count'];
 if members is not null then
  if jsonb_typeof(members)<>'array' or jsonb_array_length(members) not between 1 and 9 or length(trim(coalesce(p_data->>'lead_contribution',''))) not between 1 and 240 or length(trim(p_data->>'student'))>100 or ((p_data->>'lead_contribution')|| (p_data->>'student')) like '%@%' then raise exception 'Add a public lead contribution and 1–9 teammates. Omit emails from public credit.'; end if;
  p_data:=p_data||jsonb_build_object('team_pending',true,'team_count',jsonb_array_length(members));
 end if;
 -- Store contact and confirmations privately; public metadata is whitelisted on approval.
 insert into public.project_submissions(user_id,data) values(auth.uid(),p_data) returning id into v;
 if members is not null then
  for t in select value from jsonb_array_elements(members) loop
   pos:=pos+1;
   addr:=lower(trim(coalesce(t->>'email','')));
   if addr !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' or addr=any(emails) or length(trim(coalesce(t->>'contribution',''))) not between 1 and 240 or t->>'contribution' like '%@%' then raise exception 'Use unique teammate emails and public contributions of 1–240 characters without emails.'; end if;
   emails:=array_append(emails,addr);
   select id into who from auth.users where lower(email)=addr and email_confirmed_at is not null and deleted_at is null;
   if who=auth.uid() then raise exception 'The lead is already included.'; end if;
   -- Unmatched addresses stay pending without disclosing account registration.
   insert into circle_private.team_invites values(v,pos,who,trim(t->>'contribution'),null,false);
   perform circle_private.notice(who,'Open Account to review a project team invitation.');
  end loop;
  return v;
 end if;
 insert into public.notifications(user_id,message) select id,'New project submission awaiting review.' from public.profiles where role='admin' and not suspended;
 return v;
end $function$
;
CREATE OR REPLACE FUNCTION circle_private.review_submission(p_id uuid, p_approve boolean, p_note text, p_institution uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s public.project_submissions%rowtype; new_id uuid; clean jsonb;
begin
 perform circle_private.require_admin();
 if p_approve is null then raise exception 'Decision required.'; end if;
 select * into s from public.project_submissions where id=p_id and status='pending' for update;
 if not found then raise exception 'No pending submission.'; end if;
 if p_approve then
  if s.data->>'team_pending'='true' or (s.data ? 'team_count' and (s.user_id is null or (select count(*) from circle_private.team_invites i join public.profiles p on p.id=i.member_id where i.submission=p_id and confirmed and not suspended)<>(s.data->>'team_count')::int)) then raise exception 'Waiting for team confirmation.'; end if;
  perform pg_advisory_xact_lock(hashtext(lower(rtrim(s.data->>'repository','/'))));
  if exists(select from public.projects where not example and lower(rtrim(data->>'repository','/'))=lower(rtrim(s.data->>'repository','/'))) then raise exception 'Repository already listed.'; end if;
  if s.data->>'policy_version' is distinct from '2026-12-22-v3.1' then raise exception 'Only current production submissions can be published.'; end if;
  if coalesce(s.data->>'cover_path','')<>'' and (s.data->>'cover_rights' is distinct from 'yes' or not circle_private.valid_cover(s.data->>'cover_path',s.user_id)) then raise exception 'Cover is not available or permission is missing.'; end if;
  select coalesce(jsonb_object_agg(key,value),'{}') into clean from jsonb_each(s.data) where key=any(array['title','student','authors','team','university','country','year','description','topics','domain','degree','programme','project_type','hardware','software','project_url','repository','demo','live_demo','video_seconds','thesis','dataset','doi','orcid','resume','software_license','documentation_license','hardware_license','license_url','cover_path']);
  if p_institution is not null and not exists(select 1 from public.institutions where id=p_institution and published) then raise exception 'Select a published partner institution.'; end if;
  insert into public.projects(data,owner_id,institution_id) values(clean,s.user_id,p_institution) returning id into new_id;
  if s.user_id is not null then insert into public.project_authors values(new_id,s.user_id); end if;
  insert into public.project_authors select new_id,member_id from circle_private.team_invites where submission=p_id and confirmed;
 end if;
 insert into public.notifications(user_id,message) select member_id,case when p_approve then 'Team project approved: ' else 'Team project needs revision: ' end||(s.data->>'title') from circle_private.team_invites where submission=p_id and confirmed and member_id is not null;
 update public.project_submissions set status=case when p_approve then 'approved' else 'rejected' end, review_note=left(coalesce(p_note,''),2000) where id=p_id;
 perform circle_private.notice(s.user_id,case when p_approve then 'Project approved: ' else 'Project needs revision: ' end || (s.data->>'title'));
 insert into public.audit_logs(actor,action,object_id,note) values(auth.uid(),case when p_approve then 'approve_project' else 'reject_project' end,p_id,left(coalesce(p_note,''),2000));
end $function$;



do $test$
declare cm uuid; inst uuid; a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); u uuid; sid uuid; pid uuid; payload jsonb:='{"title":"Synthetic Team QA","student":"QA Lead","university":"Test","country":"Finland","year":"2026","description":"Group check","topics":"IoT","degree":"Master","project_type":"Course project","domain":"Energy","repository":"https://example.org/qa-team","project_url":"https://example.org/project","demo":"https://example.org/video","live_demo":"https://example.org/interactive","video_seconds":"125","software_license":"MIT","documentation_license":"CC-BY-4.0","hardware_license":"Not applicable","license_url":"https://example.org/license","permission":"yes","repository_public":"yes","template_completed":"yes","terms":"yes","rights":"yes","policy_version":"2026-12-22-v3.1","lead_contribution":"Sensors"}'; roster jsonb;
begin
 begin
 foreach u in array array[a,b,c,d] loop
 insert into auth.users(id,email,email_confirmed_at) values(u,u::text||'@example.invalid',now());
 insert into public.profiles(id,display_name,role) values(u,'Test '||left(u::text,8),case when u=d then 'admin' else 'member' end);
 insert into public.policy_acceptances(user_id,policy_version) values(u,'2026-12-22-v3.1');
 end loop;
 roster:=jsonb_build_array(jsonb_build_object('email',b::text||'@example.invalid','contribution','Firmware'),jsonb_build_object('email',c::text||'@example.invalid','contribution','Testing'));
 perform set_config('request.jwt.claim.sub',a::text,true);
 sid:=public.submit_project(payload);
 perform set_config('request.jwt.claim.sub',d::text,true);
 perform public.review_submission(sid,true,'QA');
 perform set_config('request.jwt.claim.sub',a::text,true);
 payload:=payload||jsonb_build_object('teammates',roster,'repository','https://example.org/'||a);
 sid:=public.submit_project(payload);
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform public.team_actions(sid,'decline');
 if not exists(select from public.project_submissions where id=sid and status='rejected') then raise exception 'Decline failed'; end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 sid:=public.submit_project(payload);
 perform set_config('request.jwt.claim.sub',b::text,true);
 if jsonb_array_length(public.team_actions(null,'list'))<>1 then raise exception 'Inbox failed'; end if;
 perform public.team_actions(sid,'accept');
 perform set_config('request.jwt.claim.sub',d::text,true);
 begin perform public.team_actions(sid,'accept'); raise exception 'Wrong user accepted'; exception when others then if sqlerrm<>'No open invitation for this account.' then raise; end if; end;
 begin perform public.review_submission(sid,true,'QA'); raise exception 'Early approval'; exception when others then if sqlerrm<>'Waiting for team confirmation.' then raise; end if; end;
 perform set_config('request.jwt.claim.sub',c::text,true);
 perform public.team_actions(sid,'accept');
 perform set_config('request.jwt.claim.sub',d::text,true);
 perform public.review_submission(sid,true,'QA');
 select id into strict pid from public.projects where owner_id=a and jsonb_array_length(data->'team')=3 and jsonb_array_length(data->'authors')=2 and data::text not like '%example.invalid%';
 if (select count(*) from public.project_authors where project_id=pid)<>3 then raise exception 'Missing credit'; end if;
 foreach u in array array[a,b,c] loop
 perform set_config('request.jwt.claim.sub',u::text,true);
 begin perform public.rate_project(pid,5); raise exception 'Self rating'; exception when others then if sqlerrm<>'Authors cannot rate their own projects.' then raise; end if; end;
 end loop;
 if not exists(select from public.projects where id=pid and data->>'live_demo'='https://example.org/interactive' and data->>'demo'='https://example.org/video') then raise exception 'Lost links'; end if;
 begin perform public.manage_directory('set_mode',null,'{"enabled":true}');raise exception 'Unauthorized'; exception when others then if sqlerrm<>'Administrator permission required.' then raise;end if;end;
 perform set_config('request.jwt.claim.sub',d::text,true);
 perform public.manage_directory('set_mode',null,'{"enabled":false}');
 insert into public.institutions(name,country,website,description,published) values('QA','Finland','https://example.org','Testing',true) returning id into inst;
 perform public.manage_directory('save_partner',inst,'{"name":"Edited QA","country":"Finland","website":"https://example.org","description":"Example","published":false}');
 if not exists(select from public.institutions where id=inst and name='Edited QA' and not published) then raise exception 'Partner hide failed'; end if;
 perform public.manage_directory('save_partner',inst,jsonb_build_object('name',inst,'country','Finland','website','https://example.org','description','Example','published',true));
 if not exists(select from public.institutions where id=inst and published) then raise exception 'Partner activation failed';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 cm:=public.post_comment(pid,'Sample');
 if exists(select from public.public_comments(pid)) then raise exception 'Pending exposed';end if;
 perform set_config('request.jwt.claim.sub',d::text,true);
 perform public.moderate_comment(cm,true,'QA');
 if not exists(select from public.public_comments(pid)) then raise exception 'Approval failed';end if;
 perform public.moderate_comment(cm,false,'QA');
 if exists(select from public.public_comments(pid)) then raise exception 'Hide failed';end if;
 perform public.manage_directory('delete_comment',cm);
 if exists(select from public.comments where id=cm) then raise exception 'Delete failed';end if;
 perform public.manage_directory('set_mode',null,'{"enabled":true}');
 perform set_config('request.jwt.claim.sub',b::text,true);
 cm:=public.post_comment(pid,'Auto');
 if not exists(select from public.public_comments(pid)) then raise exception 'Auto failed'; end if;
 perform public.post_comment(pid,'Edit',null,cm);
 if exists(select from public.public_comments(pid)) then raise exception 'Edited comment must await review';end if;
 perform public.delete_comment(cm);
 if exists(select from public.comments where id=cm) then raise exception 'Owner delete failed';end if;
 raise sqlstate 'ZX001' using message='rollback fixtures';
 exception when sqlstate 'ZX001' then null;
 end;
 if exists(select from auth.users where id=a) then raise exception 'Cleanup failed'; end if;
end $test$;

