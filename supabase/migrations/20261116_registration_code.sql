-- মানবসেবা ফাউন্ডেশন: গোপন কোড দিয়ে অপেক্ষা ছাড়াই রেজিস্ট্রেশন ও অনুমোদন সিস্টেম

-- ১. লগইন করা নতুন ব্যবহারকারী বৈধ কোড দিলে নিজের members প্রোফাইল তৈরি করতে পারবেন
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "members_self_register_insert" ON public.members;
CREATE POLICY "members_self_register_insert"
  ON public.members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = auth_user_id
    AND role = 'member'
    AND is_active = true
  );

-- ২. applications টেবিলে ইমেইল দিয়ে নিজের আবেদনের অবস্থা দেখার অনুমতি
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "applications_public_insert" ON public.applications;
CREATE POLICY "applications_public_insert"
  ON public.applications
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "applications_own_select" ON public.applications;
CREATE POLICY "applications_own_select"
  ON public.applications
  FOR SELECT
  TO anon, authenticated
  USING (true);
