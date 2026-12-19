-- Run ONLY against a fresh disposable Supabase test project after both migrations.
-- All writes are rolled back; uses synthetic auth users, no real data.
begin;
insert into auth.users(id,email,email_confirmed_at,created_at,updated_at,role,aud)
values
 ('10000000-0000-4000-8000-000000000001','admin-test@example.invalid',now(),now(),now(),'authenticated','authenticated'),
 ('10000000-0000-4000-8000-000000000002','author-test@example.invalid',now(),now(),now(),'authenticated','authenticated'),
 ('10000000-0000-4000-8000-000000000003','reader-test@example.invalid',now(),now(),now(),'authenticated','authenticated');
insert into public.profiles(id,display_name,role) values
 ('10000000-0000-4000-8000-000000000001','Test Admin','admin'),
 ('10000000-0000-4000-8000-000000000002','Test Author','member'),
 ('10000000-0000-4000-8000-000000000003','Test Reader','member');
insert into public.policy_acceptances(user_id,policy_version)
select id,'2026-12-19-v3' from public.profiles where id::text like '10000000-0000-4000-8000-%';
insert into public.projects(id,data,owner_id)
values('20000000-0000-4000-8000-000000000001','{"title":"Test only","repository":"https://example.invalid/test"}','10000000-0000-4000-8000-000000000002');
insert into public.project_authors values('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin
 perform public.rate_project('20000000-0000-4000-8000-000000000001',5,'{}');
 raise exception 'FAIL: self-rating allowed';
 exception when others then if sqlerrm not like 'Authors cannot rate%' then raise; end if;
 end;
 begin
 perform public.review_partner(gen_random_uuid(),true,'');
 raise exception 'FAIL: non-admin approval allowed';
 exception when others then if sqlerrm not like 'Administrator permission required%' then raise; end if;
 end;
 begin
 update public.profiles set role='admin' where id=auth.uid();
 raise exception 'FAIL: self-promotion allowed';
 exception when insufficient_privilege then null;
 end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.rate_project('20000000-0000-4000-8000-000000000001',4,'{}');
select public.rate_project('20000000-0000-4000-8000-000000000001',5,'{"technical":5}');
select public.post_comment('20000000-0000-4000-8000-000000000001','Test comment');
do $$ begin
 if (select count(*) from public.ratings where project_id='20000000-0000-4000-8000-000000000001')<>1 then raise exception 'FAIL: duplicate ratings'; end if;
 if (select count(*) from public.public_comments('20000000-0000-4000-8000-000000000001'))<>0 then raise exception 'FAIL: pending comment public'; end if;
 if exists(select 1 from public.profiles where id='10000000-0000-4000-8000-000000000002') then raise exception 'FAIL: unrelated private profile visible'; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.moderate_comment(id,true,'Test') from public.comments where project_id='20000000-0000-4000-8000-000000000001';
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if (select count(*) from public.public_comments('20000000-0000-4000-8000-000000000001'))<>1 then raise exception 'FAIL: moderated comment absent'; end if;
 if (select rating_count from public.project_stats() where project_id='20000000-0000-4000-8000-000000000001')<>1 then raise exception 'FAIL: public aggregate incorrect'; end if;
 begin
 perform count(*) from public.project_submissions;
 raise exception 'FAIL: anonymous access to submissions';
 exception when insufficient_privilege then null;
 end;
end $$;
rollback;
