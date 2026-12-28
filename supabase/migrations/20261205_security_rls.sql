-- ═══════════════════════════════════════════════════════════════════
-- মানবসেবা ফাউন্ডেশন — নিরাপত্তা RLS + অনুপস্থিত স্কিমা (অডিট ধাপ ১ ও D-3)
-- তারিখ: ২০২৬-১২-০৫ · পুরো ফাইলটি একবারে চালান · সব ধাপ idempotent
-- ═══════════════════════════════════════════════════════════════════

-- ── ১) ভূমিকা যাচাইয়ের সহায়ক ফাংশন ─────────────────────────────
create or replace function public.current_member_id()
returns uuid language sql stable security definer set search_path = public as $$
  select m.id from public.members m
  where m.auth_user_id = auth.uid() and coalesce(m.is_active, true) = true
  limit 1;
$$;

create or replace function public.my_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.members
  where auth_user_id = auth.uid() and coalesce(is_active, true) = true
  limit 1;
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('admin','president','general_secretary','cashier'), false);
$$;

-- ── ২) এই টেবিলগুলোর পুরোনো সব পলিসি মুছে নতুন করে সাজানো ──────
do $$
declare p record;
begin
  for p in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('donations','expenses','monthly_fees','projects',
                        'notices','settings','blood_donors','blood_requests')
  loop
    execute format('drop policy if exists %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- ── ৩) settings-এর অনুপস্থিত কলাম (D-3: হোমপেজের লক্ষ্যমাত্রা বার) ──
alter table if exists public.settings
  add column if not exists goal_title text default 'তহবিল সংগ্রহের লক্ষ্যমাত্রা',
  add column if not exists target_amount numeric default 200000,
  add column if not exists collected_amount numeric,
  add column if not exists target_goal numeric default 200000,
  add column if not exists current_collection numeric;

update public.settings
set goal_title    = coalesce(goal_title, 'তহবিল সংগ্রহের লক্ষ্যমাত্রা'),
    target_amount = coalesce(target_amount, target_goal, 200000),
    target_goal   = coalesce(target_goal, target_amount, 200000)
where id = 1;

-- ── ৪) আর্থিক ও কনটেন্ট টেবিল: পড়া সবার, লেখা শুধু স্টাফের (D-1) ──
alter table public.donations enable row level security;
create policy donations_read   on public.donations for select to anon, authenticated using (true);
create policy donations_insert on public.donations for insert to authenticated with check (public.is_staff());
create policy donations_update on public.donations for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy donations_delete on public.donations for delete to authenticated using (public.my_role() = 'admin');

alter table public.expenses enable row level security;
create policy expenses_read   on public.expenses for select to anon, authenticated using (true);
create policy expenses_insert on public.expenses for insert to authenticated with check (public.is_staff());
create policy expenses_update on public.expenses for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy expenses_delete on public.expenses for delete to authenticated using (public.my_role() = 'admin');

alter table public.monthly_fees enable row level security;
create policy monthly_fees_read   on public.monthly_fees for select to anon, authenticated using (true);
create policy monthly_fees_insert on public.monthly_fees for insert to authenticated with check (public.is_staff());
create policy monthly_fees_update on public.monthly_fees for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy monthly_fees_delete on public.monthly_fees for delete to authenticated using (public.my_role() = 'admin');

alter table public.projects enable row level security;
create policy projects_read   on public.projects for select to anon, authenticated using (true);
create policy projects_insert on public.projects for insert to authenticated with check (public.is_staff());
create policy projects_update on public.projects for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy projects_delete on public.projects for delete to authenticated using (public.my_role() = 'admin');

alter table public.notices enable row level security;
create policy notices_read   on public.notices for select to anon, authenticated using (true);
create policy notices_insert on public.notices for insert to authenticated
  with check (public.is_staff() or public.my_role() = 'publicity');
create policy notices_update on public.notices for update to authenticated
  using (public.is_staff() or public.my_role() = 'publicity')
  with check (public.is_staff() or public.my_role() = 'publicity');
create policy notices_delete on public.notices for delete to authenticated using (public.my_role() = 'admin');

alter table public.settings enable row level security;
create policy settings_read   on public.settings for select to anon, authenticated using (true);
create policy settings_insert on public.settings for insert to authenticated with check (public.my_role() = 'admin');
create policy settings_update on public.settings for update to authenticated
  using (public.my_role() in ('admin','president','general_secretary','cashier','health'))
  with check (public.my_role() in ('admin','president','general_secretary','cashier','health'));
create policy settings_delete on public.settings for delete to authenticated using (public.my_role() = 'admin');

-- ── ৫) রক্ত: অনুরোধ সবাই দিতে পারে, বদলানো/মোছা শুধু দায়িত্বপ্রাপ্তদের ──
alter table public.blood_requests enable row level security;
create policy blood_requests_read   on public.blood_requests for select to anon, authenticated using (true);
create policy blood_requests_insert on public.blood_requests for insert to anon, authenticated with check (true);
create policy blood_requests_update on public.blood_requests for update to authenticated
  using (public.is_staff() or public.my_role() = 'health')
  with check (public.is_staff() or public.my_role() = 'health');
create policy blood_requests_delete on public.blood_requests for delete to authenticated
  using (public.is_staff() or public.my_role() = 'health'
         or created_at < now() - interval '3 days');

-- ── ৬) রক্তদাতার ফোন নম্বর সুরক্ষা (D-2) ──────────────────────────
-- পাবলিক ভিউ: ফোন/হোয়াটসঅ্যাপ ছাড়া
create or replace view public.blood_donors_public as
  select id, member_id, full_name, blood_group, district, upazila,
         available, total_donations, last_donated, created_at, facebook_url
  from public.blood_donors;
grant select on public.blood_donors_public to anon, authenticated;

-- মূল টেবিল: শুধু লগইন করা সদস্যরা; নিজের সারি নিজে, বাকি স্টাফ
alter table public.blood_donors enable row level security;
create policy blood_donors_select on public.blood_donors for select to authenticated using (true);
create policy blood_donors_insert on public.blood_donors for insert to authenticated
  with check (public.is_staff() or member_id = public.current_member_id());
create policy blood_donors_update on public.blood_donors for update to authenticated
  using (public.is_staff() or member_id = public.current_member_id())
  with check (public.is_staff() or member_id = public.current_member_id());
create policy blood_donors_delete on public.blood_donors for delete to authenticated
  using (public.is_staff() or member_id = public.current_member_id());

-- নম্বর চাওয়ার লগ (অপব্যবহার রোধে)
create table if not exists public.contact_requests (
  id uuid primary key default gen_random_uuid(),
  requester uuid not null,
  donor_id uuid not null,
  created_at timestamptz not null default now()
);
alter table public.contact_requests enable row level security;

-- লগইন করা ব্যবহারকারী একবারে একটি নম্বর চাইবে (দিনে সর্বোচ্চ ৫টি)
create or replace function public.request_donor_contact(p_donor_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_phone text;
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  if (select count(*) from public.contact_requests
      where requester = auth.uid()
        and created_at > now() - interval '1 day') >= 5
  then raise exception 'daily limit reached'; end if;
  select phone into v_phone from public.blood_donors where id = p_donor_id;
  if v_phone is null then raise exception 'donor not found'; end if;
  insert into public.contact_requests(requester, donor_id) values (auth.uid(), p_donor_id);
  return v_phone;
end $$;
grant execute on function public.request_donor_contact(uuid) to authenticated;

-- ── ৭) notice_reactions টেবিল (D-3: প্রতি নোটিশে ৪০৪ বন্ধ) ────────
CREATE TABLE IF NOT EXISTS public.notice_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notice_id uuid NOT NULL REFERENCES public.notices(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  reaction text NOT NULL CHECK (reaction IN ('like', 'love', 'support', 'pray', 'celebrate')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (notice_id, member_id, reaction)
);

CREATE INDEX IF NOT EXISTS idx_notice_reactions_notice_id
  ON public.notice_reactions (notice_id);

ALTER TABLE public.notice_reactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notice_reactions_read_all ON public.notice_reactions;
CREATE POLICY notice_reactions_read_all
  ON public.notice_reactions FOR SELECT USING (true);

DROP POLICY IF EXISTS notice_reactions_insert_own ON public.notice_reactions;
CREATE POLICY notice_reactions_insert_own
  ON public.notice_reactions FOR INSERT TO authenticated
  WITH CHECK (member_id = public.current_member_id());

DROP POLICY IF EXISTS notice_reactions_delete_own ON public.notice_reactions;
CREATE POLICY notice_reactions_delete_own
  ON public.notice_reactions FOR DELETE TO authenticated
  USING (member_id = public.current_member_id());
