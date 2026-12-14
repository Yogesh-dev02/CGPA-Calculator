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
