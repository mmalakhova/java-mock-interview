-- Run after fixtures.sql and migrations in a disposable PostgreSQL instance.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
insert into public.personal_questions(id,section,title)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','mq','Private question A');
do $$ begin
  if (select count(*) from public.personal_questions) <> 1 then raise exception 'Owner cannot read own question'; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$
declare affected integer;
begin
  if exists(select 1 from public.personal_questions) then raise exception 'Cross-account read allowed'; end if;
  update public.personal_questions set title='Stolen';
  get diagnostics affected=row_count;
  if affected<>0 then raise exception 'Cross-account update allowed'; end if;
  delete from public.personal_questions;
  get diagnostics affected=row_count;
  if affected<>0 then raise exception 'Cross-account delete allowed'; end if;
  begin
    insert into public.personal_questions(user_id,section,title) values ('11111111-1111-4111-8111-111111111111','core','Forged owner');
    raise exception 'Forged owner accepted';
  exception when insufficient_privilege then null;
  end;
end $$;
insert into public.personal_questions(section,title) values ('core','Private question B');
do $$ begin
  if (select count(*) from public.personal_questions)<>1 then raise exception 'Second owner isolation failed'; end if;
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
  begin
    perform 1 from public.personal_questions;
    raise exception 'Anonymous read allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.personal_questions(section,title) values ('core','Anonymous');
    raise exception 'Anonymous insert allowed';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$ begin
  begin
    update public.personal_questions set user_id='22222222-2222-4222-8222-222222222222';
    raise exception 'Owner transfer allowed';
  exception when insufficient_privilege then null;
  end;
end $$;
update public.personal_questions set answer='Updated answer',section='core' where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
do $$ begin
  if not exists(select 1 from public.personal_questions where answer='Updated answer' and section='core') then raise exception 'Owner update failed'; end if;
end $$;
delete from public.personal_questions where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
do $$ begin
  if exists(select 1 from public.personal_questions) then raise exception 'Owner delete failed'; end if;
end $$;
rollback;
