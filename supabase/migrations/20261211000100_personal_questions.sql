begin;
create table public.personal_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  section text not null check (section in ('core','concurrency','spring','data','buildtest','mq','net','devops','high','liveCoding','systemDesign','codeReview')),
  title text not null check (char_length(btrim(title)) between 1 and 500),
  answer text not null default '' check (char_length(answer) <= 50000),
  company text not null default '' check (char_length(company) <= 200),
  difficulty text not null default 'Middle' check (difficulty in ('Не отмечена','Junior','Middle','Middle+','Senior')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index personal_questions_owner_section_idx on public.personal_questions(user_id, section, id);
alter table public.personal_questions enable row level security;
revoke all on public.personal_questions from public, anon, authenticated;
grant select, insert, update, delete on public.personal_questions to authenticated;
create policy personal_questions_select on public.personal_questions for select to authenticated using ((select auth.uid()) = user_id);
create policy personal_questions_insert on public.personal_questions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy personal_questions_update on public.personal_questions for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy personal_questions_delete on public.personal_questions for delete to authenticated using ((select auth.uid()) = user_id);
create function public.touch_personal_question() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = clock_timestamp();
  return new;
end;
$$;
create trigger personal_question_updated before update on public.personal_questions for each row execute function public.touch_personal_question();
commit;
