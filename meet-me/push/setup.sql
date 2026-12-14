-- Only the recipient can read the notice. The blocker's identity is not stored here.
create table if not exists public.mm_block_notices (
 id uuid primary key default gen_random_uuid(),
 member uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
create index if not exists mm_block_notices_member on public.mm_block_notices(member,created_at desc);
alter table public.mm_block_notices enable row level security;
revoke all on public.mm_block_notices from public, anon, authenticated;
grant select on public.mm_block_notices to authenticated;
drop policy if exists mm_notice_recipient on public.mm_block_notices;
create policy mm_notice_recipient on public.mm_block_notices for select to authenticated using (member=(select auth.uid()));

create or replace function public.mm_block_notice() returns trigger language plpgsql
security definer set search_path='' as $$
begin
 if new.kind='block' and new.target is not null and new.actor<>new.target then
   insert into public.mm_block_notices(member) values (new.target::uuid);
 end if;
 return new;
exception when others then
 raise warning 'Block notice was not recorded (%)',SQLSTATE;
 return new;
end $$;
revoke all on function public.mm_block_notice() from public,anon,authenticated;
drop trigger if exists mm_record_block on public.mm_activity;
create trigger mm_record_block after insert on public.mm_activity
 for each row when (new.kind='block') execute function public.mm_block_notice();

-- Meet Me • run once in the Supabase SQL editor for the existing Meet Me project.
create extension if not exists pg_net;
create table if not exists public.mm_push_devices (
 endpoint text primary key check (length(endpoint) between 40 and 2048),
 member uuid not null references auth.users(id) on delete cascade,
 touched timestamptz not null default now()
);
create index if not exists mm_push_member_idx on public.mm_push_devices(member);
create table if not exists public.mm_push_settings (
 id int primary key check (id=1),
 hook text not null default (gen_random_uuid()::text || gen_random_uuid()::text),
 vapid jsonb
);
alter table public.mm_push_devices enable row level security;
alter table public.mm_push_settings enable row level security;
revoke all on public.mm_push_devices,public.mm_push_settings from public,anon,authenticated;
grant select,insert,update,delete on public.mm_push_devices,public.mm_push_settings to service_role;
insert into public.mm_push_settings(id) values(1) on conflict do nothing;

create or replace function public.mm_push_event() returns trigger language plpgsql
security definer set search_path='' as $$
declare who uuid[]; pass text;
begin
 if new.kind='message' and new.body like '[MMchat1]{"type":"seen",%' then return new; end if;
 if new.kind='block' then
   who := array[new.target::uuid];
 elsif new.kind='message' then
   select array_agg(v::uuid) into who from jsonb_array_elements_text(to_jsonb(new.members)) as x(v);
 elsif new.kind='follow' then
   who := array[new.target::uuid];
 elsif new.kind in ('comment','like') then
   select array[actor::uuid] into who from public.mm_activity where id=new.parent and kind='post';
 else return new;
 end if;
 select array_agg(distinct d.member) into who from public.mm_push_devices d
 where d.member=any(who) and d.member<>new.actor::uuid
 and (new.kind='block' or not exists(select 1 from public.mm_activity b where b.kind='block' and
 ((b.actor::uuid=d.member and b.target::uuid=new.actor::uuid) or
 (b.target::uuid=d.member and b.actor::uuid=new.actor::uuid))));
 if who is null then return new; end if;
 select hook into pass from public.mm_push_settings where id=1;
 perform net.http_post(
   url:='https://tehllubrubzoaopxavfm.supabase.co/functions/v1/meet-push',
   headers:=jsonb_build_object('Content-Type','application/json','x-mm-hook',pass),
   body:=jsonb_build_object('members',who),timeout_milliseconds:=20000);
 return new;
exception when others then
 raise warning 'Meet Me push could not be queued (%)',SQLSTATE;
 return new;
end $$;
revoke all on function public.mm_push_event() from public,anon,authenticated;
drop trigger if exists mm_push_after_insert on public.mm_activity;
create trigger mm_push_after_insert after insert on public.mm_activity
 for each row execute function public.mm_push_event();
