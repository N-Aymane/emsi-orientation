-- Bootstrap in a new Supabase project through the SQL editor.
-- For an existing project, generate a migration with `supabase migration new` first.
create table if not exists public.conversations (
 id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(title) <= 80),
 data jsonb not null check (jsonb_typeof(data) = 'object'),
 updated_at timestamptz not null default now()
);
create index if not exists conversations_owner_updated on public.conversations(user_id, updated_at desc);
alter table public.conversations enable row level security;
revoke all on public.conversations from anon;
grant select, insert, update, delete on public.conversations to authenticated;
create policy conversations_read_own on public.conversations for select to authenticated using ((select auth.uid()) = user_id);
create policy conversations_insert_own on public.conversations for insert to authenticated with check ((select auth.uid()) = user_id);
create policy conversations_update_own on public.conversations for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy conversations_delete_own on public.conversations for delete to authenticated using ((select auth.uid()) = user_id);
