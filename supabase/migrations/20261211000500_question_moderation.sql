begin;
create table public.question_moderators (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.question_moderators enable row level security;
revoke all on public.question_moderators from public,anon,authenticated;
create function public.is_question_moderator() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.question_moderators where user_id=auth.uid());
$$;
revoke all on function public.is_question_moderator() from public,anon,authenticated;
grant execute on function public.is_question_moderator() to authenticated;
alter table public.questions drop constraint questions_status_check;
alter table public.questions add constraint questions_status_check check(status in ('pending','published','changes_requested','rejected','archived'));
alter table public.questions alter column status set default 'pending';
alter table public.questions add column moderation_note text not null default '' check(char_length(moderation_note)<=2000);
-- Preserve original catalog; any previously submitted community content must be reviewed.
update public.questions set status='pending' where source='community' and status='published';
drop policy questions_read on public.questions;
create policy questions_public_read on public.questions for select to anon,authenticated using(status='published');
create policy questions_author_read on public.questions for select to authenticated using(author_id=(select auth.uid()));
create policy questions_moderator_read on public.questions for select to authenticated using((select public.is_question_moderator()));
drop policy questions_create on public.questions;
create policy questions_create on public.questions for insert to authenticated with check(author_id=(select auth.uid()) and source='community' and status='pending');
drop policy questions_edit on public.questions;
create policy questions_edit on public.questions for update to authenticated using(author_id=(select auth.uid()) and source='community' and status in ('pending','changes_requested','rejected','published')) with check(author_id=(select auth.uid()) and source='community' and status='pending');
drop policy questions_delete on public.questions;
create policy questions_delete on public.questions for delete to authenticated using(author_id=(select auth.uid()) and source='community' and status in ('pending','changes_requested','rejected'));
create table public.question_moderation_events (
 id bigint generated always as identity primary key,
 question_id text not null,
 moderator_id uuid references auth.users(id) on delete set null,
 from_status text not null,
 to_status text not null,
 note text not null default '',
 created_at timestamptz not null default now()
);
alter table public.question_moderation_events enable row level security;
revoke all on public.question_moderation_events from public,anon,authenticated;
grant select on public.question_moderation_events to authenticated;
create policy moderation_events_admin_read on public.question_moderation_events for select to authenticated using((select public.is_question_moderator()));
create index question_moderation_events_question_idx on public.question_moderation_events(question_id,created_at desc);
create function public.normalized_question_title(p_title text) returns text
language sql immutable set search_path='' as $$ select lower(btrim(regexp_replace(p_title,'[[:space:]]+',' ','g'))) $$;
create function public.validate_question_submission() returns trigger
language plpgsql security definer set search_path='' as $$
declare normalized text;
begin
 if new.source<>'community' then return new; end if;
 new.title:=btrim(new.title);
 new.company:=btrim(new.company);
 if new.chapter<>'' and (new.section<>'mq' or not exists(select 1 from public.questions where source='original' and section=new.section and chapter=new.chapter)) then raise exception 'Недопустимая глава раздела'; end if;
 normalized:=public.normalized_question_title(new.title);
 if char_length(normalized)<1 then raise exception 'Укажи формулировку вопроса'; end if;
 -- Serialize identical titles in the same section, including concurrent submissions.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.section||':'||normalized,0));
 if exists(select 1 from public.questions q where q.section=new.section and q.id<>new.id and q.status in ('pending','published','changes_requested') and public.normalized_question_title(q.title)=normalized) then
   raise exception 'В этом разделе уже есть такой вопрос или он ожидает проверки' using errcode='23505';
 end if;
 new.status:='pending';
 new.moderation_note:='';
 return new;
end;
$$;
create trigger question_submission_insert before insert on public.questions for each row execute function public.validate_question_submission();
create trigger question_submission_edit before update of section,title,answer,company,difficulty,chapter on public.questions for each row execute function public.validate_question_submission();
-- Review RPC exposes only a controlled state machine, never role assignment or arbitrary SQL.
create function public.review_question(p_id text,p_expected_updated_at timestamptz,p_status text,p_note text default '') returns public.questions
language plpgsql security definer set search_path='' as $$
declare q public.questions; previous text; reason text:=btrim(coalesce(p_note,''));
begin
 if not public.is_question_moderator() then raise exception 'Moderator access required' using errcode='42501'; end if;
 select * into q from public.questions where id=p_id for update;
 if not found or q.source<>'community' then raise exception 'Community question not found'; end if;
 if q.updated_at is distinct from p_expected_updated_at then raise exception 'Вопрос изменился. Обнови список.' using errcode='40001'; end if;
 previous:=q.status;
 if not coalesce((previous='pending' and p_status in ('published','changes_requested','rejected')) or (previous='published' and p_status in ('archived','changes_requested')) or (previous in ('rejected','archived','changes_requested') and p_status='pending'),false) then raise exception 'Недопустимый переход статуса'; end if;
 if p_status in ('changes_requested','rejected','archived') and char_length(reason)=0 then raise exception 'Укажи причину решения'; end if;
 if char_length(reason)>2000 then raise exception 'Комментарий слишком длинный'; end if;
 if p_status='published' and char_length(btrim(regexp_replace(q.answer,'[[:space:]]+',' ','g')))=0 then raise exception 'Для публикации нужен ответ'; end if;
 if p_status in ('pending','published') then
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(q.section||':'||public.normalized_question_title(q.title),0));
   if exists(select 1 from public.questions other where other.section=q.section and other.id<>q.id and other.status in ('pending','published','changes_requested') and public.normalized_question_title(other.title)=public.normalized_question_title(q.title)) then raise exception 'Дубликат вопроса' using errcode='23505'; end if;
 end if;
 update public.questions set status=p_status, moderation_note=case when p_status in ('published','pending') then '' else reason end where id=q.id returning * into q;
 insert into public.question_moderation_events(question_id,moderator_id,from_status,to_status,note) values(q.id,auth.uid(),previous,p_status,reason);
 return q;
end;
$$;
revoke all on function public.review_question(text,timestamptz,text,text) from public,anon,authenticated;
grant execute on function public.review_question(text,timestamptz,text,text) to authenticated;
revoke all on function public.validate_question_submission() from public,anon,authenticated;
commit;
