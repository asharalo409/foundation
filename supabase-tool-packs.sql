-- ════════════════════════════════════════════════════════════════
-- টুল প্যাক — ডিভাইস-সিঙ্ক চালু করার SQL (ঐচ্ছিক)
-- Supabase Dashboard → SQL Editor-এ একবার চালালেই হবে।
-- এই টেবিল না থাকলেও অ্যাপ পুরোপুরি চলবে — প্যাক তখন শুধু
-- প্রতিটি ফোনের localStorage-এ থাকে। টেবিল থাকলে ব্যক্তিগত প্যাক
-- লগইন করা সব ডিভাইসে সিঙ্ক হবে এবং অ্যাডমিন সবার জন্য প্যাক
-- (is_global) বানাতে পারবেন।
-- ════════════════════════════════════════════════════════════════

-- অ্যাডমিন যাচাই: members টেবিলে যাঁর role = 'admin' (অ্যাপের ভূমিকা-ব্যবস্থা অনুযায়ী)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.members
    where auth_user_id = auth.uid() and role = 'admin'
  );
$$;

create table if not exists public.tool_packs (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  items jsonb not null default '[]'::jsonb,
  is_global boolean not null default false,
  updated_at timestamptz not null default now()
);

create index if not exists tool_packs_user_idx on public.tool_packs (user_id);
create index if not exists tool_packs_global_idx on public.tool_packs (is_global) where is_global;

alter table public.tool_packs enable row level security;

-- দেখা: নিজের প্যাক অথবা সবার (global) প্যাক
drop policy if exists tool_packs_select on public.tool_packs;
create policy tool_packs_select on public.tool_packs
  for select to authenticated
  using (user_id = auth.uid() or is_global = true);

-- যোগ: শুধু নিজের নামে; global বানাতে হলে অ্যাডমিন হতে হবে
drop policy if exists tool_packs_insert on public.tool_packs;
create policy tool_packs_insert on public.tool_packs
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and (is_global = false or public.is_admin())
  );

-- বদলানো: নিজের প্যাক; global প্যাক শুধু অ্যাডমিন
drop policy if exists tool_packs_update on public.tool_packs;
create policy tool_packs_update on public.tool_packs
  for update to authenticated
  using (user_id = auth.uid() or (is_global = true and public.is_admin()))
  with check (
    user_id = auth.uid()
    and (is_global = false or public.is_admin())
  );

-- মোছা: নিজের প্যাক; global প্যাক শুধু অ্যাডমিন
drop policy if exists tool_packs_delete on public.tool_packs;
create policy tool_packs_delete on public.tool_packs
  for delete to authenticated
  using (user_id = auth.uid() or (is_global = true and public.is_admin()));

grant select, insert, update, delete on public.tool_packs to authenticated;
