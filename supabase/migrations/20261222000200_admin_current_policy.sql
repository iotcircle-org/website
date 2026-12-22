-- Require the current production policy; keep existing owner-only authorization and audit.
create or replace function circle_private.admin_set_role(p_user uuid,p_admin boolean) returns void language plpgsql security definer set search_path='' as $$
declare target public.profiles%rowtype;
begin
 if not circle_private.can_manage_admins() then raise exception 'Platform owner permission required.'; end if;
 if p_user is null or p_admin is null then raise exception 'Account and decision required.'; end if;
 if exists(select 1 from circle_private.admin_managers where user_id=p_user) then raise exception 'Platform owners cannot be changed here.'; end if;
 select * into target from public.profiles where id=p_user for update;
 if not found then raise exception 'Account not found.'; end if;
 if p_admin and (target.suspended or not exists(select 1 from auth.users where id=p_user and email_confirmed_at is not null)
 or not exists(select 1 from public.policy_acceptances where user_id=p_user and policy_version='2026-12-22-v3.1')) then
  raise exception 'Administrator must have verified email, accepted current policies and be active.';
 end if;
 if target.role=(case when p_admin then 'admin' else 'member' end) then return; end if;
 update public.profiles set role=case when p_admin then 'admin' else 'member' end where id=p_user;
 insert into public.audit_logs(actor,action,object_id) values(auth.uid(),case when p_admin then 'appoint_admin' else 'remove_admin' end,p_user);
 perform circle_private.notice(p_user,case when p_admin then 'You were appointed an IoT Circle administrator.' else 'Your administrator access was removed.' end);
end
$$;

