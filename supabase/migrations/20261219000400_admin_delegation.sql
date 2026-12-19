-- Only a platform owner, bootstrapped by the database operator after verified sign-in,
-- can appoint or remove administrators. Ordinary admins moderate but cannot grant privileges.
begin;
create table circle_private.admin_managers (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now()
);
alter table circle_private.admin_managers enable row level security;
revoke all on circle_private.admin_managers from public, anon, authenticated;

create function circle_private.can_manage_admins() returns boolean language sql stable security definer set search_path='' as $$
 select circle_private.is_admin() and exists(select 1 from circle_private.admin_managers where user_id=auth.uid())
$$;
create function circle_private.admin_find_account(p_email text) returns table(id uuid,display_name text,role text,suspended boolean)
language plpgsql stable security definer set search_path='' as $$
begin
 if not circle_private.can_manage_admins() then raise exception 'Platform owner permission required.'; end if;
 if p_email is null or length(trim(p_email)) not between 3 and 254 then raise exception 'Enter the exact registered email.'; end if;
 return query select p.id,p.display_name,p.role,p.suspended from public.profiles p join auth.users u on u.id=p.id
 where lower(u.email)=lower(trim(p_email)) and u.email_confirmed_at is not null;
end
$$;
create function circle_private.admin_set_role(p_user uuid,p_admin boolean) returns void language plpgsql security definer set search_path='' as $$
declare target public.profiles%rowtype;
begin
 if not circle_private.can_manage_admins() then raise exception 'Platform owner permission required.'; end if;
 if p_user is null or p_admin is null then raise exception 'Account and decision required.'; end if;
 if exists(select 1 from circle_private.admin_managers where user_id=p_user) then raise exception 'Platform owners cannot be changed here.'; end if;
 select * into target from public.profiles where id=p_user for update;
 if not found then raise exception 'Account not found.'; end if;
 if p_admin and (target.suspended or not exists(select 1 from auth.users where id=p_user and email_confirmed_at is not null)
 or not exists(select 1 from public.policy_acceptances where user_id=p_user and policy_version='2026-12-19-v3')) then
  raise exception 'Administrator must have verified email, accepted current policies and be active.';
 end if;
 if target.role=(case when p_admin then 'admin' else 'member' end) then return; end if;
 update public.profiles set role=case when p_admin then 'admin' else 'member' end where id=p_user;
 insert into public.audit_logs(actor,action,object_id) values(auth.uid(),case when p_admin then 'appoint_admin' else 'remove_admin' end,p_user);
 perform circle_private.notice(p_user,case when p_admin then 'You were appointed an IoT Circle administrator.' else 'Your administrator access was removed.' end);
end
$$;

create function public.can_manage_admins() returns boolean language sql stable security invoker set search_path='' as $$
 select circle_private.can_manage_admins()
$$;
create function public.admin_find_account(p_email text) returns table(id uuid,display_name text,role text,suspended boolean)
 language sql stable security invoker set search_path='' as $$
 select * from circle_private.admin_find_account($1)
$$;
create function public.admin_set_role(p_user uuid,p_admin boolean) returns void language sql security invoker set search_path='' as $$
 select circle_private.admin_set_role($1,$2)
$$;
revoke all on function circle_private.can_manage_admins(),circle_private.admin_find_account(text),circle_private.admin_set_role(uuid,boolean),
 public.can_manage_admins(),public.admin_find_account(text),public.admin_set_role(uuid,boolean) from public, anon, authenticated;
grant execute on function circle_private.can_manage_admins(),circle_private.admin_find_account(text),circle_private.admin_set_role(uuid,boolean),
 public.can_manage_admins(),public.admin_find_account(text),public.admin_set_role(uuid,boolean) to authenticated;
notify pgrst,'reload schema';
commit;
