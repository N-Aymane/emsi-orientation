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

create function public.orientation_consume_request_limit(p_bucket_key text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare allowed boolean; at_time timestamptz := clock_timestamp();
begin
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
revoke all on function public.orientation_consume_request_limit(text) from public;
grant execute on function public.orientation_consume_request_limit(text) to anon, authenticated;
comment on function public.orientation_consume_request_limit(text) is 'Guest budget consumption only. Fixed 30/min cap; input must be server-HMAC fingerprint, not an IP or user data. No counter reads, resets or cap changes exposed.';
