begin;
create table public.study_progress (
 user_id uuid primary key references auth.users(id) on delete cascade,
 state jsonb not null default '{"version":2,"topics":{},"quiz":{},"flash":{},"history":[],"last":null,"theme":"light"}'::jsonb,
 updated_at timestamptz not null default now(),
 check(jsonb_typeof(state)='object' and octet_length(state::text)<=5000000)
);
create table public.study_operations (
 user_id uuid not null references auth.users(id) on delete cascade,
 operation_id uuid not null,
 created_at timestamptz not null default now(),
 primary key(user_id,operation_id)
);
alter table public.study_progress enable row level security;
alter table public.study_operations enable row level security;
revoke all on public.study_progress,public.study_operations from public,anon,authenticated;
grant select on public.study_progress to authenticated;
create policy study_progress_read on public.study_progress for select to authenticated using(user_id=(select auth.uid()));
-- Only this RPC writes. The authenticated ID is derived from the JWT, never from a caller argument.
create function public.apply_study_patch(p_owner uuid,p_operation uuid,p_patch jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); s jsonb; k text; item text; value jsonb; bucket jsonb; h jsonb;
begin
 if uid is null or uid is distinct from p_owner then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_operation is null or jsonb_typeof(p_patch) is distinct from 'object' or octet_length(p_patch::text)>5000000 then raise exception 'Invalid progress patch'; end if;
 insert into public.study_progress(user_id) values(uid) on conflict do nothing;
 select state into s from public.study_progress where user_id=uid for update;
 if exists(select 1 from public.study_operations where user_id=uid and operation_id=p_operation) then return s; end if;
 if p_patch ? 'replace' then
   s:=p_patch->'replace';
 else
   foreach k in array array['topics','quiz','flash'] loop
     if p_patch ? k then
       bucket:=coalesce(s->k,'{}'::jsonb);
       for item,value in select e.key,e.value from jsonb_each(p_patch->k) e loop
         if value='null'::jsonb then bucket:=bucket-item;
         elsif k='topics' and jsonb_typeof(value)='object' then
           bucket:=jsonb_set(bucket,array[item],coalesce(bucket->item,'{}'::jsonb)||value,true);
         else bucket:=jsonb_set(bucket,array[item],value,true);
         end if;
       end loop;
       s:=jsonb_set(s,array[k],bucket,true);
     end if;
   end loop;
   if p_patch ? 'last' then s:=jsonb_set(s,array['last'],p_patch->'last',true); end if;
   if p_patch ? 'theme' then s:=jsonb_set(s,array['theme'],p_patch->'theme',true); end if;
   if p_patch ? 'append' then
     h:=coalesce(s->'history','[]'::jsonb)||(p_patch->'append');
     select coalesce(jsonb_agg(e.value order by e.ordinality),'[]'::jsonb) into h
       from jsonb_array_elements(h) with ordinality e(value,ordinality)
       where e.ordinality>greatest(jsonb_array_length(h)-200,0);
     s:=jsonb_set(s,array['history'],h,true);
   end if;
 end if;
 if s->>'version' is distinct from '2' or jsonb_typeof(s->'topics') is distinct from 'object' or jsonb_typeof(s->'quiz') is distinct from 'object' or jsonb_typeof(s->'flash') is distinct from 'object' or jsonb_typeof(s->'history') is distinct from 'array' then raise exception 'Invalid study state'; end if;
 update public.study_progress set state=s,updated_at=clock_timestamp() where user_id=uid;
 insert into public.study_operations(user_id,operation_id) values(uid,p_operation);
 return s;
end;
$$;
revoke all on function public.apply_study_patch(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.apply_study_patch(uuid,uuid,jsonb) to authenticated;
commit;
