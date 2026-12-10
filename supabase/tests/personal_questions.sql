begin;
insert into public.question_moderators(user_id) values ('33333333-3333-4333-8333-333333333333');
-- Seed content is public. Guests cannot write it.
set local role anon;
do $$ begin
 if (select count(*) from public.questions)<>263 then raise exception 'Seed not visible to guest'; end if;
 if not exists(select 1 from public.study_banks where jsonb_array_length(payload->'quiz')=107 and jsonb_array_length(payload->'cards')=92) then raise exception 'Training banks unavailable'; end if;
 begin
  insert into public.questions(section,title) values('core','Forbidden');
  raise exception 'Guest can publish';
 exception when insufficient_privilege then null; end;
 begin
  perform state from public.study_progress;
  raise exception 'Guest can read progress';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
insert into public.questions(section,title,answer,chapter) values('mq','Community A','Original answer','Kafka · Producer изнутри');
do $$ declare affected integer; begin
 if (select count(*) from public.questions)<>264 or not exists(select 1 from public.questions where title='Community A' and status='pending') then raise exception 'Pending question missing'; end if;
 begin
  insert into public.questions(section,title) values('mq','  COMMUNITY   a  ');
  raise exception 'Duplicate accepted';
 exception when unique_violation then null; end;
 begin
  perform public.review_question((select id from public.questions where title='Community A'),(select updated_at from public.questions where title='Community A'),'published','');
  raise exception 'Author can approve';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.question_moderators(user_id) values ('11111111-1111-4111-8111-111111111111');
  raise exception 'Self-grant allowed';
 exception when insufficient_privilege then null; end;
 update public.questions set title='Forbidden' where source='original';
 get diagnostics affected=row_count;
 if affected<>0 then raise exception 'Original content edited'; end if;
 begin
  update public.questions set source='original' where title='Community A';
  raise exception 'Source escalation allowed';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.questions(section,title,status) values('mq','Status escalation','published');
  raise exception 'Status escalation allowed';
 exception when insufficient_privilege then null; end;
end $$;
select public.apply_study_patch('11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','{"topics":{"core-1":{"status":"known"}},"append":[{"kind":"Мок","topic":"Core","result":"1/1"}]}');
select public.apply_study_patch('11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','{"append":[{"kind":"Мок"}]}');
select public.apply_study_patch('11111111-1111-4111-8111-111111111111','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','{"topics":{"core-1":{"note":"private A"},"mq-1":{"status":"learning"}}}');
do $$ begin
 if not exists(select 1 from public.study_progress where state#>>'{topics,core-1,status}'='known' and state#>>'{topics,core-1,note}'='private A' and jsonb_array_length(state->'history')=1) then raise exception 'Patch merge or retry deduplication failed'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
 if exists(select 1 from public.questions where title='Community A') then raise exception 'Pending visible to guest'; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$ begin
 if exists(select 1 from public.questions where title='Community A') then raise exception 'Pending visible to another user'; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',true);
do $$ declare q public.questions; begin
 if not public.is_question_moderator() then raise exception 'Moderator missing'; end if;
 select * into q from public.questions where title='Community A';
 if q.status is distinct from 'pending' then raise exception 'Pending not visible to moderator'; end if;
 perform public.review_question(q.id,q.updated_at,'changes_requested','Уточнить ответ');
 if not exists(select 1 from public.question_moderation_events where question_id=q.id and to_status='changes_requested') then raise exception 'Audit missing'; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$ begin
 if not exists(select 1 from public.questions where title='Community A' and status='changes_requested' and moderation_note='Уточнить ответ') then raise exception 'Feedback missing'; end if;
end $$;
update public.questions set answer='Correct answer' where title='Community A';
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',true);
do $$ declare q public.questions; begin
 select * into q from public.questions where title='Community A';
 if q.status<>'pending' or q.moderation_note<>'' then raise exception 'Resubmission failed'; end if;
 perform public.review_question(q.id,q.updated_at,'published','');
 begin
  perform public.review_question(q.id,q.updated_at,'archived','Old version');
  raise exception 'Stale review accepted';
 exception when serialization_failure then null; end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$ declare affected integer; begin
 if not exists(select 1 from public.questions where title='Community A') then raise exception 'Community question not shared'; end if;
 update public.questions set answer='Stolen' where title='Community A';
 get diagnostics affected=row_count;
 if affected<>0 then raise exception 'Cross-author edit allowed'; end if;
 delete from public.questions where title='Community A';
 get diagnostics affected=row_count;
 if affected<>0 then raise exception 'Cross-author delete allowed'; end if;
 if exists(select 1 from public.study_progress) then raise exception 'Cross-account read allowed'; end if;
 begin
  perform public.apply_study_patch('11111111-1111-4111-8111-111111111111','cccccccc-cccc-4ccc-8ccc-cccccccccccc','{}');
  raise exception 'Cross-account RPC allowed';
 exception when insufficient_privilege then null; end;
end $$;
select public.apply_study_patch('22222222-2222-4222-8222-222222222222','dddddddd-dddd-4ddd-8ddd-dddddddddddd','{"topics":{"core-1":{"status":"weak"}}}');
do $$ begin
 if not exists(select 1 from public.study_progress where state#>>'{topics,core-1,status}'='weak' and state#>>'{topics,core-1,note}' is null) then raise exception 'Independent progress failed'; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
update public.questions set answer='Updated',section='core',chapter='' where title='Community A';
do $$ begin
 if not exists(select 1 from public.questions where title='Community A' and answer='Updated' and section='core' and status='pending') then raise exception 'Author cannot edit'; end if;
end $$;
delete from public.questions where title='Community A';
do $$ begin
 if (select count(*) from public.questions)<>263 then raise exception 'Author cannot delete'; end if;
end $$;
insert into public.questions(section,title,answer) values('core','Empty answer test','');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',true);
do $$ declare q public.questions; begin
 select * into q from public.questions where title='Empty answer test';
 begin
  perform public.review_question(q.id,q.updated_at,'published','');
  raise exception 'Empty answer approved' using errcode='XX000';
 exception when raise_exception then null; end;
 begin
  perform public.review_question(q.id,q.updated_at,'rejected','');
  raise exception 'Missing reason accepted' using errcode='XX000';
 exception when raise_exception then null; end;
 perform public.review_question(q.id,q.updated_at,'rejected','Incomplete');
 select * into q from public.questions where title='Empty answer test';
 perform public.review_question(q.id,q.updated_at,'pending','');
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
update public.questions set answer='Complete answer' where title='Empty answer test';
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',true);
do $$ declare q public.questions; begin
 select * into q from public.questions where title='Empty answer test';
 perform public.review_question(q.id,q.updated_at,'published','');
 select * into q from public.questions where title='Empty answer test';
 perform public.review_question(q.id,q.updated_at,'archived','Outdated');
end $$;
reset role;
set local role anon;
do $$ begin
 if exists(select 1 from public.questions where title='Empty answer test') then raise exception 'Archived question still public'; end if;
end $$;
rollback;
