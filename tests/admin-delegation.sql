-- Disposable staging only. All synthetic accounts and changes are rolled back.
begin;
insert into auth.users(id,email,email_confirmed_at,created_at,updated_at,role,aud) values
 ('10000000-0000-4000-8000-000000000011','owner-test@example.invalid',now(),now(),now(),'authenticated','authenticated'),
 ('10000000-0000-4000-8000-000000000012','moderator-test@example.invalid',now(),now(),now(),'authenticated','authenticated'),
 ('10000000-0000-4000-8000-000000000013','member-test@example.invalid',now(),now(),now(),'authenticated','authenticated'),
 ('10000000-0000-4000-8000-000000000014','unverified-test@example.invalid',null,now(),now(),'authenticated','authenticated');
insert into public.profiles(id,display_name,role) values
 ('10000000-0000-4000-8000-000000000011','Test Owner','admin'),
 ('10000000-0000-4000-8000-000000000012','Test Moderator','admin'),
 ('10000000-0000-4000-8000-000000000013','Test Member','member'),
 ('10000000-0000-4000-8000-000000000014','Unverified Member','member');
insert into public.policy_acceptances(user_id,policy_version)
select id,'2026-12-22-v3.1' from public.profiles where id::text like '10000000-0000-4000-8000-00000000001%';
insert into circle_private.admin_managers(user_id) values('10000000-0000-4000-8000-000000000011');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000012',true);
do $$ begin
 if public.can_manage_admins() then raise exception 'FAIL: moderator has owner permissions'; end if;
 begin
  perform public.admin_set_role('10000000-0000-4000-8000-000000000013',true);
  raise exception 'FAIL: moderator promoted member';
 exception when others then if sqlerrm not like 'Platform owner permission required%' then raise; end if;
 end;
 begin
  perform public.admin_find_account('member-test@example.invalid');
  raise exception 'FAIL: moderator can look up private email';
 exception when others then if sqlerrm not like 'Platform owner permission required%' then raise; end if;
 end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000011',true);
do $$ begin
 if not public.can_manage_admins() then raise exception 'FAIL: owner cannot manage admins'; end if;
 if (select count(*) from public.admin_find_account('MEMBER-TEST@example.invalid'))<>1 then raise exception 'FAIL: verified lookup'; end if;
 if (select count(*) from public.admin_find_account('unverified-test@example.invalid'))<>0 then raise exception 'FAIL: unverified lookup'; end if;
 begin
  perform public.admin_set_role('10000000-0000-4000-8000-000000000011',false);
  raise exception 'FAIL: owner removal allowed';
 exception when others then if sqlerrm not like 'Platform owners cannot%' then raise; end if;
 end;
 begin
  perform public.admin_set_role('10000000-0000-4000-8000-000000000014',true);
  raise exception 'FAIL: unverified promoted';
 exception when others then if sqlerrm not like 'Administrator must have verified email%' then raise; end if;
 end;
 perform public.admin_set_role('10000000-0000-4000-8000-000000000013',true);
 if (select role from public.profiles where id='10000000-0000-4000-8000-000000000013')<>'admin' then raise exception 'FAIL: promotion'; end if;
 perform public.admin_set_role('10000000-0000-4000-8000-000000000013',false);
 if (select role from public.profiles where id='10000000-0000-4000-8000-000000000013')<>'member' then raise exception 'FAIL: revocation'; end if;
 if (select count(*) from public.audit_logs where actor=auth.uid() and object_id='10000000-0000-4000-8000-000000000013' and action in ('appoint_admin','remove_admin'))<>2 then raise exception 'FAIL: audit events'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000013',true);
do $$ begin
 if public.can_manage_admins() then raise exception 'FAIL: member has owner rights'; end if;
 begin
  perform 1 from circle_private.admin_managers;
  raise exception 'FAIL: private manager table readable';
 exception when insufficient_privilege then null;
 end;
end $$;
rollback;
