-- Shared guest request budgets. Never expose the counter table through the Data API.
create schema if not exists private;
create table private.orientation_request_limits (
 bucket_key text primary key check (bucket_key ~ '^[0-9a-f]{64}$'),
 window_start timestamptz not null,
 request_count integer not null check (request_count >= 0)
);
create index orientation_request_limits_window on private.orientation_request_limits(window_start);
alter table private.orientation_request_limits enable row level security;
revoke all on private.orientation_request_limits from public, anon, authenticated;

create table private.orientation_limiter_config (
 singleton boolean primary key default true check(singleton),
 secret_hash text not null
);
alter table private.orientation_limiter_config enable row level security;
revoke all on private.orientation_limiter_config from public, anon, authenticated;
-- After this migration, run `node scripts/rate-limit-config.mjs` locally and execute
-- its SQL output in this project's SQL editor. Only the hash is stored in the DB.
create function public.orientation_consume_request_budget(p_bucket_key text,p_token text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare allowed boolean; at_time timestamptz := clock_timestamp();
begin
 if p_token is null or not exists (
  select 1 from private.orientation_limiter_config
  where secret_hash=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_token,'UTF8')),'hex')
 ) then return false; end if;
 if p_bucket_key is null or p_bucket_key !~ '^[0-9a-f]{64}$' then return false; end if;
 insert into private.orientation_request_limits as counters(bucket_key,window_start,request_count)
 values (p_bucket_key,at_time,1)
 on conflict (bucket_key) do update set
 request_count = case when counters.window_start <= at_time - interval '1 minute' then 1 else counters.request_count + 1 end,
 window_start = case when counters.window_start <= at_time - interval '1 minute' then at_time else counters.window_start end
 returning request_count <= 30 into allowed;
 if random() < 0.01 then
  delete from private.orientation_request_limits where window_start < at_time - interval '1 day';
 end if;
 return allowed;
end;
$$;
revoke all on function public.orientation_consume_request_budget(text,text) from public;
grant execute on function public.orientation_consume_request_budget(text,text) to anon, authenticated;
comment on function public.orientation_consume_request_budget(text,text) is 'Application-secret gated budget consumption only. Fixed cap, private HMAC buckets, no counter reads or resets exposed.';
