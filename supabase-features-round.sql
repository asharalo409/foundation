-- ════════════════════════════════════════════════════════════════
-- Round-5 ফিচার — ক্লাউড সিঙ্ক চালু করার SQL (ঐচ্ছিক) / Optional sync layer
-- Supabase Dashboard → SQL Editor-এ একবার চালালেই হবে।
-- Run this once in the Supabase SQL Editor to enable cloud sync for
-- the round-5 local-first features: সভার হাজিরা (meetings/attendance),
-- স্বেচ্ছাসেবী পয়েন্ট (volunteer points), অনুষ্ঠানের অ্যালবাম
-- (event albums), পরামর্শ বাক্স (suggestions), বড় খরচের অনুমোদন
-- (expense approvals) এবং নথি ভল্টের মেটাডেটা (vault documents)।
-- এই টেবিলগুলো না থাকলেও অ্যাপ পুরোপুরি চলবে — তখন সব ডেটা শুধু
-- প্রতিটি ডিভাইসের localStorage / IndexedDB-তে থাকে।
-- Without these tables the app works fully locally; the tables are
-- only the meta/sync layer. নথি ভল্টের ক্ষেত্রে শুধু মেটাডেটা এখানে
-- থাকে — ফাইলের বাইটস ডিভাইসেই থাকে (vault_documents note below)।
-- ════════════════════════════════════════════════════════════════

-- অ্যাডমিন যাচাই (tool-packs SQL-এও আছে; এখানে CREATE OR REPLACE দিয়ে
-- একই সংজ্ঞা নিরাপদে পুনঃস্থাপন করা হলো — দ্বিগুণ সংজ্ঞা নয়)।
-- is_admin() is also defined in supabase-tool-packs.sql; CREATE OR REPLACE
-- keeps one identical definition, so running both files is safe.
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

-- ── সভা / Meetings ─────────────────────────────────────────────
create table if not exists public.meetings (
  id uuid primary key,
  title text not null,
  date date,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists meetings_date_idx on public.meetings (date);

-- ── সভার হাজিরা / Meeting attendance ───────────────────────────
create table if not exists public.meeting_attendance (
  id uuid primary key,
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  member_id uuid not null,
  present boolean not null default false,
  marked_at timestamptz not null default now()
);

create index if not exists meeting_attendance_meeting_idx on public.meeting_attendance (meeting_id);
create index if not exists meeting_attendance_member_idx on public.meeting_attendance (member_id);

-- ── স্বেচ্ছাসেবী পয়েন্ট / Volunteer points ─────────────────────
create table if not exists public.volunteer_points (
  id uuid primary key,
  member_id uuid not null,
  points int not null default 0,
  reason text,
  awarded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists volunteer_points_member_idx on public.volunteer_points (member_id);

-- ── অনুষ্ঠানের অ্যালবাম / Event albums (metadata; photo bytes stay on device / storage) ──
create table if not exists public.event_albums (
  id uuid primary key,
  title text not null,
  date date,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ── পরামর্শ বাক্স / Suggestions ────────────────────────────────
create table if not exists public.suggestions (
  id uuid primary key,
  member_id uuid null,
  name text null,
  category text not null,
  body text not null,
  status text not null default 'new',
  created_at timestamptz not null default now()
);

create index if not exists suggestions_status_idx on public.suggestions (status);

-- ── বড় খরচের অনুমোদন / Expense approvals (overlay decisions) ──
create table if not exists public.expense_approvals (
  id uuid primary key,
  expense_id uuid not null,
  status text not null,
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz not null default now()
);

create index if not exists expense_approvals_expense_idx on public.expense_approvals (expense_id);

-- ── নথি ভল্ট / Vault documents — METADATA ONLY ─────────────────
-- শুধু নাম/ধরন/আকার এখানে থাকে; ফাইলের আসল বাইটস ডিভাইসের
-- IndexedDB-তেই থাকে, এই টেবিলে কোনো ফাইল আপলোড হয় না।
-- Metadata only: file bytes stay on the device, never in this table.
create table if not exists public.vault_documents (
  id uuid primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  category text,
  size_bytes bigint,
  created_at timestamptz not null default now()
);

create index if not exists vault_documents_owner_idx on public.vault_documents (owner_id);

-- ── RLS চালু / Enable row level security ───────────────────────
alter table public.meetings enable row level security;
alter table public.meeting_attendance enable row level security;
alter table public.volunteer_points enable row level security;
alter table public.event_albums enable row level security;
alter table public.suggestions enable row level security;
alter table public.expense_approvals enable row level security;
alter table public.vault_documents enable row level security;

-- ── নীতিমালা / Policies ────────────────────────────────────────
-- tool-packs ফাইলের মতোই authenticated ব্যবহারকারীদের জন্য উন্মুক্ত
-- (permissive) নীতি: লগইন করা সদস্যরা দেখতে/যোগ/বদলাতে/মুছতে পারবেন।
-- Permissive authenticated policies, same style as supabase-tool-packs.sql.

drop policy if exists meetings_select on public.meetings;
create policy meetings_select on public.meetings for select to authenticated using (true);
drop policy if exists meetings_insert on public.meetings;
create policy meetings_insert on public.meetings for insert to authenticated with check (true);
drop policy if exists meetings_update on public.meetings;
create policy meetings_update on public.meetings for update to authenticated using (true) with check (true);
drop policy if exists meetings_delete on public.meetings;
create policy meetings_delete on public.meetings for delete to authenticated using (true);

drop policy if exists meeting_attendance_select on public.meeting_attendance;
create policy meeting_attendance_select on public.meeting_attendance for select to authenticated using (true);
drop policy if exists meeting_attendance_insert on public.meeting_attendance;
create policy meeting_attendance_insert on public.meeting_attendance for insert to authenticated with check (true);
drop policy if exists meeting_attendance_update on public.meeting_attendance;
create policy meeting_attendance_update on public.meeting_attendance for update to authenticated using (true) with check (true);
drop policy if exists meeting_attendance_delete on public.meeting_attendance;
create policy meeting_attendance_delete on public.meeting_attendance for delete to authenticated using (true);

drop policy if exists volunteer_points_select on public.volunteer_points;
create policy volunteer_points_select on public.volunteer_points for select to authenticated using (true);
drop policy if exists volunteer_points_insert on public.volunteer_points;
create policy volunteer_points_insert on public.volunteer_points for insert to authenticated with check (true);
drop policy if exists volunteer_points_update on public.volunteer_points;
create policy volunteer_points_update on public.volunteer_points for update to authenticated using (true) with check (true);
drop policy if exists volunteer_points_delete on public.volunteer_points;
create policy volunteer_points_delete on public.volunteer_points for delete to authenticated using (true);

drop policy if exists event_albums_select on public.event_albums;
create policy event_albums_select on public.event_albums for select to authenticated using (true);
drop policy if exists event_albums_insert on public.event_albums;
create policy event_albums_insert on public.event_albums for insert to authenticated with check (true);
drop policy if exists event_albums_update on public.event_albums;
create policy event_albums_update on public.event_albums for update to authenticated using (true) with check (true);
drop policy if exists event_albums_delete on public.event_albums;
create policy event_albums_delete on public.event_albums for delete to authenticated using (true);

drop policy if exists suggestions_select on public.suggestions;
create policy suggestions_select on public.suggestions for select to authenticated using (true);
drop policy if exists suggestions_insert on public.suggestions;
create policy suggestions_insert on public.suggestions for insert to authenticated with check (true);
drop policy if exists suggestions_update on public.suggestions;
create policy suggestions_update on public.suggestions for update to authenticated using (true) with check (true);
drop policy if exists suggestions_delete on public.suggestions;
create policy suggestions_delete on public.suggestions for delete to authenticated using (true);

drop policy if exists expense_approvals_select on public.expense_approvals;
create policy expense_approvals_select on public.expense_approvals for select to authenticated using (true);
drop policy if exists expense_approvals_insert on public.expense_approvals;
create policy expense_approvals_insert on public.expense_approvals for insert to authenticated with check (true);
drop policy if exists expense_approvals_update on public.expense_approvals;
create policy expense_approvals_update on public.expense_approvals for update to authenticated using (true) with check (true);
drop policy if exists expense_approvals_delete on public.expense_approvals;
create policy expense_approvals_delete on public.expense_approvals for delete to authenticated using (true);

drop policy if exists vault_documents_select on public.vault_documents;
create policy vault_documents_select on public.vault_documents for select to authenticated using (true);
drop policy if exists vault_documents_insert on public.vault_documents;
create policy vault_documents_insert on public.vault_documents for insert to authenticated with check (true);
drop policy if exists vault_documents_update on public.vault_documents;
create policy vault_documents_update on public.vault_documents for update to authenticated using (true) with check (true);
drop policy if exists vault_documents_delete on public.vault_documents;
create policy vault_documents_delete on public.vault_documents for delete to authenticated using (true);

grant select, insert, update, delete on public.meetings to authenticated;
grant select, insert, update, delete on public.meeting_attendance to authenticated;
grant select, insert, update, delete on public.volunteer_points to authenticated;
grant select, insert, update, delete on public.event_albums to authenticated;
grant select, insert, update, delete on public.suggestions to authenticated;
grant select, insert, update, delete on public.expense_approvals to authenticated;
grant select, insert, update, delete on public.vault_documents to authenticated;

-- ── Bilingual notices (round 5, item 31) ─────────────────────────────
-- English title/body for notices; the app falls back to on-device storage until these exist.
ALTER TABLE public.notices ADD COLUMN IF NOT EXISTS title_en text;
ALTER TABLE public.notices ADD COLUMN IF NOT EXISTS body_en text;
