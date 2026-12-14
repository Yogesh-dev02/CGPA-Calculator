create or replace function public.mm_end_call(call_id uuid, result text, duration_s integer) returns boolean
language plpgsql security definer set search_path='' as $$
declare prior jsonb;
begin
 if auth.uid() is null or result is null or result not in ('ended','declined','missed','failed','cancelled') or duration_s is null or duration_s not between 0 and 86400 then return false;end if;
 select substring(body from 10)::jsonb into prior from public.mm_activity
 where id=call_id and actor=auth.uid() and kind='message' and body like '[MMchat1]{"type":"call",%' and cardinality(members)=2 for update;
 if prior is null or prior->>'type' is distinct from 'call' or prior ? 'outcome' then return false;end if;
 update public.mm_activity set body='[MMchat1]'||jsonb_build_object('type','call','to',prior->>'to','video',prior->'video','outcome',result,'seconds',duration_s)::text where id=call_id and actor=auth.uid();
 return found;
end $$;
revoke all on function public.mm_end_call(uuid,text,integer) from public,anon;
grant execute on function public.mm_end_call(uuid,text,integer) to authenticated;