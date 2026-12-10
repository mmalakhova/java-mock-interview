-- Replaces the unmerged private-only proposal. Shared catalog and future publication status.
begin;
create table public.questions (
  id text primary key default ('community-' || gen_random_uuid()::text),
  author_id uuid default auth.uid() references auth.users(id) on delete set null,
  section text not null check (section in ('core','concurrency','spring','data','buildtest','mq','net','devops','high','liveCoding','systemDesign','codeReview')),
  title text not null check (char_length(btrim(title)) between 1 and 500),
  chapter text not null default '' check (char_length(chapter)<=200),
  position integer not null default 100000 check(position>0),
  answer text not null default '' check (char_length(answer)<=50000),
  company text not null default '' check (char_length(company)<=200),
  difficulty text not null default 'Не отмечена' check (difficulty in ('Не отмечена','Junior','Middle','Middle+','Senior')),
  source text not null default 'community' check (source in ('original','community')),
  status text not null default 'published' check(status in ('published','pending','rejected','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index questions_section_order_idx on public.questions(section,position,created_at,id);
create index questions_author_idx on public.questions(author_id);
alter table public.questions enable row level security;
revoke all on public.questions from public, anon, authenticated;
grant select on public.questions to anon,authenticated;
grant insert(section,title,answer,company,difficulty,chapter) on public.questions to authenticated;
grant update(section,title,answer,company,difficulty,chapter) on public.questions to authenticated;
grant delete on public.questions to authenticated;
create policy questions_read on public.questions for select to anon,authenticated using (status='published' or author_id=(select auth.uid()));
create policy questions_create on public.questions for insert to authenticated with check (author_id=(select auth.uid()) and source='community' and status='published');
create policy questions_edit on public.questions for update to authenticated using (author_id=(select auth.uid()) and source='community' and status='published') with check (author_id=(select auth.uid()) and source='community' and status='published');
create policy questions_delete on public.questions for delete to authenticated using (author_id=(select auth.uid()) and source='community' and status='published');
create function public.touch_question() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=clock_timestamp(); return new; end;
$$;
create trigger question_updated before update on public.questions for each row execute function public.touch_question();
commit;
