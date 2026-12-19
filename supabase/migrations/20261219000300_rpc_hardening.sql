-- Keep elevated implementations in a non-exposed schema. Public RPCs are invoker wrappers.
begin;
alter function public.save_profile(text,text,text,boolean) set schema circle_private;
create function public.save_profile(p_name text,p_bio text,p_orcid text,p_accept boolean) returns void language sql security invoker set search_path='' as $$
  select circle_private.save_profile($1,$2,$3,$4)
$$;
revoke all on function public.save_profile(text,text,text,boolean) from public, anon, authenticated;
grant execute on function public.save_profile(text,text,text,boolean) to authenticated;
revoke all on function circle_private.save_profile(text,text,text,boolean) from public, anon, authenticated;
grant execute on function circle_private.save_profile(text,text,text,boolean) to authenticated;

alter function public.submit_project(jsonb) set schema circle_private;
create function public.submit_project(p_data jsonb) returns uuid language sql security invoker set search_path='' as $$
  select circle_private.submit_project($1)
$$;
revoke all on function public.submit_project(jsonb) from public, anon, authenticated;
grant execute on function public.submit_project(jsonb) to authenticated;
revoke all on function circle_private.submit_project(jsonb) from public, anon, authenticated;
grant execute on function circle_private.submit_project(jsonb) to authenticated;

alter function public.apply_partner(jsonb) set schema circle_private;
create function public.apply_partner(p_data jsonb) returns uuid language sql security invoker set search_path='' as $$
  select circle_private.apply_partner($1)
$$;
revoke all on function public.apply_partner(jsonb) from public, anon, authenticated;
grant execute on function public.apply_partner(jsonb) to authenticated;
revoke all on function circle_private.apply_partner(jsonb) from public, anon, authenticated;
grant execute on function circle_private.apply_partner(jsonb) to authenticated;

alter function public.review_submission(uuid,boolean,text,uuid) set schema circle_private;
create function public.review_submission(p_id uuid,p_approve boolean,p_note text,p_institution uuid default null) returns void language sql security invoker set search_path='' as $$
  select circle_private.review_submission($1,$2,$3,$4)
$$;
revoke all on function public.review_submission(uuid,boolean,text,uuid) from public, anon, authenticated;
grant execute on function public.review_submission(uuid,boolean,text,uuid) to authenticated;
revoke all on function circle_private.review_submission(uuid,boolean,text,uuid) from public, anon, authenticated;
grant execute on function circle_private.review_submission(uuid,boolean,text,uuid) to authenticated;

alter function public.review_partner(uuid,boolean,text) set schema circle_private;
create function public.review_partner(p_id uuid,p_approve boolean,p_note text) returns void language sql security invoker set search_path='' as $$
  select circle_private.review_partner($1,$2,$3)
$$;
revoke all on function public.review_partner(uuid,boolean,text) from public, anon, authenticated;
grant execute on function public.review_partner(uuid,boolean,text) to authenticated;
revoke all on function circle_private.review_partner(uuid,boolean,text) from public, anon, authenticated;
grant execute on function circle_private.review_partner(uuid,boolean,text) to authenticated;

alter function public.rate_project(uuid,integer,jsonb) set schema circle_private;
create function public.rate_project(p_project uuid,p_stars integer,p_criteria jsonb default '{}') returns void language sql security invoker set search_path='' as $$
  select circle_private.rate_project($1,$2,$3)
$$;
revoke all on function public.rate_project(uuid,integer,jsonb) from public, anon, authenticated;
grant execute on function public.rate_project(uuid,integer,jsonb) to authenticated;
revoke all on function circle_private.rate_project(uuid,integer,jsonb) from public, anon, authenticated;
grant execute on function circle_private.rate_project(uuid,integer,jsonb) to authenticated;

alter function public.remove_rating(uuid) set schema circle_private;
create function public.remove_rating(p_project uuid) returns void language sql security invoker set search_path='' as $$
  select circle_private.remove_rating($1)
$$;
revoke all on function public.remove_rating(uuid) from public, anon, authenticated;
grant execute on function public.remove_rating(uuid) to authenticated;
revoke all on function circle_private.remove_rating(uuid) from public, anon, authenticated;
grant execute on function circle_private.remove_rating(uuid) to authenticated;

alter function public.post_comment(uuid,text,uuid,uuid) set schema circle_private;
create function public.post_comment(p_project uuid,p_body text,p_parent uuid default null,p_edit uuid default null) returns uuid language sql security invoker set search_path='' as $$
  select circle_private.post_comment($1,$2,$3,$4)
$$;
revoke all on function public.post_comment(uuid,text,uuid,uuid) from public, anon, authenticated;
grant execute on function public.post_comment(uuid,text,uuid,uuid) to authenticated;
revoke all on function circle_private.post_comment(uuid,text,uuid,uuid) from public, anon, authenticated;
grant execute on function circle_private.post_comment(uuid,text,uuid,uuid) to authenticated;

alter function public.delete_comment(uuid) set schema circle_private;
create function public.delete_comment(p_id uuid) returns void language sql security invoker set search_path='' as $$
  select circle_private.delete_comment($1)
$$;
revoke all on function public.delete_comment(uuid) from public, anon, authenticated;
grant execute on function public.delete_comment(uuid) to authenticated;
revoke all on function circle_private.delete_comment(uuid) from public, anon, authenticated;
grant execute on function circle_private.delete_comment(uuid) to authenticated;

alter function public.moderate_comment(uuid,boolean,text) set schema circle_private;
create function public.moderate_comment(p_id uuid,p_approve boolean,p_note text) returns void language sql security invoker set search_path='' as $$
  select circle_private.moderate_comment($1,$2,$3)
$$;
revoke all on function public.moderate_comment(uuid,boolean,text) from public, anon, authenticated;
grant execute on function public.moderate_comment(uuid,boolean,text) to authenticated;
revoke all on function circle_private.moderate_comment(uuid,boolean,text) from public, anon, authenticated;
grant execute on function circle_private.moderate_comment(uuid,boolean,text) to authenticated;

alter function public.set_reaction(uuid,text,boolean) set schema circle_private;
create function public.set_reaction(p_project uuid,p_kind text,p_enabled boolean) returns void language sql security invoker set search_path='' as $$
  select circle_private.set_reaction($1,$2,$3)
$$;
revoke all on function public.set_reaction(uuid,text,boolean) from public, anon, authenticated;
grant execute on function public.set_reaction(uuid,text,boolean) to authenticated;
revoke all on function circle_private.set_reaction(uuid,text,boolean) from public, anon, authenticated;
grant execute on function circle_private.set_reaction(uuid,text,boolean) to authenticated;

alter function public.report_content(uuid,text,uuid) set schema circle_private;
create function public.report_content(p_project uuid,p_reason text,p_comment uuid default null) returns void language sql security invoker set search_path='' as $$
  select circle_private.report_content($1,$2,$3)
$$;
revoke all on function public.report_content(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.report_content(uuid,text,uuid) to authenticated;
revoke all on function circle_private.report_content(uuid,text,uuid) from public, anon, authenticated;
grant execute on function circle_private.report_content(uuid,text,uuid) to authenticated;

alter function public.resolve_report(uuid,boolean,text) set schema circle_private;
create function public.resolve_report(p_id uuid,p_dismiss boolean,p_note text) returns void language sql security invoker set search_path='' as $$
  select circle_private.resolve_report($1,$2,$3)
$$;
revoke all on function public.resolve_report(uuid,boolean,text) from public, anon, authenticated;
grant execute on function public.resolve_report(uuid,boolean,text) to authenticated;
revoke all on function circle_private.resolve_report(uuid,boolean,text) from public, anon, authenticated;
grant execute on function circle_private.resolve_report(uuid,boolean,text) to authenticated;

alter function public.admin_project_visibility(uuid,boolean,text) set schema circle_private;
create function public.admin_project_visibility(p_project uuid,p_visible boolean,p_note text) returns void language sql security invoker set search_path='' as $$
  select circle_private.admin_project_visibility($1,$2,$3)
$$;
revoke all on function public.admin_project_visibility(uuid,boolean,text) from public, anon, authenticated;
grant execute on function public.admin_project_visibility(uuid,boolean,text) to authenticated;
revoke all on function circle_private.admin_project_visibility(uuid,boolean,text) from public, anon, authenticated;
grant execute on function circle_private.admin_project_visibility(uuid,boolean,text) to authenticated;

alter function public.admin_add_author(uuid,uuid) set schema circle_private;
create function public.admin_add_author(p_project uuid,p_user uuid) returns void language sql security invoker set search_path='' as $$
  select circle_private.admin_add_author($1,$2)
$$;
revoke all on function public.admin_add_author(uuid,uuid) from public, anon, authenticated;
grant execute on function public.admin_add_author(uuid,uuid) to authenticated;
revoke all on function circle_private.admin_add_author(uuid,uuid) from public, anon, authenticated;
grant execute on function circle_private.admin_add_author(uuid,uuid) to authenticated;

alter function public.admin_suspend(uuid,boolean) set schema circle_private;
create function public.admin_suspend(p_user uuid,p_suspend boolean) returns void language sql security invoker set search_path='' as $$
  select circle_private.admin_suspend($1,$2)
$$;
revoke all on function public.admin_suspend(uuid,boolean) from public, anon, authenticated;
grant execute on function public.admin_suspend(uuid,boolean) to authenticated;
revoke all on function circle_private.admin_suspend(uuid,boolean) from public, anon, authenticated;
grant execute on function circle_private.admin_suspend(uuid,boolean) to authenticated;

alter function public.mark_notifications_seen() set schema circle_private;
create function public.mark_notifications_seen() returns void language sql security invoker set search_path='' as $$
  select circle_private.mark_notifications_seen()
$$;
revoke all on function public.mark_notifications_seen() from public, anon, authenticated;
grant execute on function public.mark_notifications_seen() to authenticated;
revoke all on function circle_private.mark_notifications_seen() from public, anon, authenticated;
grant execute on function circle_private.mark_notifications_seen() to authenticated;

alter function public.project_stats() set schema circle_private;
create function public.project_stats() returns table(project_id uuid,average numeric,rating_count bigint,likes bigint,comment_count bigint) language sql stable security invoker set search_path='' as $$
  select * from circle_private.project_stats()
$$;
revoke all on function public.project_stats() from public, anon, authenticated;
grant execute on function public.project_stats() to authenticated, anon;
revoke all on function circle_private.project_stats() from public, anon, authenticated;
grant execute on function circle_private.project_stats() to authenticated, anon;

alter function public.public_comments(uuid) set schema circle_private;
create function public.public_comments(p_project uuid) returns table(id uuid,parent_id uuid,body text,display_name text,created_at timestamptz) language sql stable security invoker set search_path='' as $$
  select * from circle_private.public_comments($1)
$$;
revoke all on function public.public_comments(uuid) from public, anon, authenticated;
grant execute on function public.public_comments(uuid) to authenticated, anon;
revoke all on function circle_private.public_comments(uuid) from public, anon, authenticated;
grant execute on function circle_private.public_comments(uuid) to authenticated, anon;

alter function public.coordinator_projects() set schema circle_private;
create function public.coordinator_projects() returns table(id uuid,data jsonb,published boolean) language sql stable security invoker set search_path='' as $$
  select * from circle_private.coordinator_projects()
$$;
revoke all on function public.coordinator_projects() from public, anon, authenticated;
grant execute on function public.coordinator_projects() to authenticated;
revoke all on function circle_private.coordinator_projects() from public, anon, authenticated;
grant execute on function circle_private.coordinator_projects() to authenticated;

notify pgrst, 'reload schema';
commit;
