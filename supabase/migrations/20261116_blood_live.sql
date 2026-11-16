-- মানবসেবা ফাউন্ডেশন: জরুরি রক্তদান (তাৎক্ষণিক প্রকাশ, ২৪ ঘন্টা পর স্বয়ংক্রিয়ভাবে মুছে যাওয়া, ম্যানেজ টিক)

ALTER TABLE public.blood_requests
  ADD COLUMN IF NOT EXISTS patient_problem text,
  ADD COLUMN IF NOT EXISTS needed_by timestamptz,
  ADD COLUMN IF NOT EXISTS urgent boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS applicant_name text,
  ADD COLUMN IF NOT EXISTS is_managed boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS managed_at timestamptz,
  ADD COLUMN IF NOT EXISTS managed_by text;

ALTER TABLE public.blood_requests ENABLE ROW LEVEL SECURITY;

-- সবার জন্য দেখা ও সরাসরি আবেদন প্রকাশের অনুমতি (অপেক্ষা ছাড়াই)
DROP POLICY IF EXISTS "blood_requests_public_select" ON public.blood_requests;
CREATE POLICY "blood_requests_public_select"
  ON public.blood_requests
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "blood_requests_public_insert" ON public.blood_requests;
CREATE POLICY "blood_requests_public_insert"
  ON public.blood_requests
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- ম্যানেজ স্ট্যাটাস আপডেট ও মেয়াদোত্তীর্ণ রিকোয়েস্ট পরিষ্কারের অনুমতি
DROP POLICY IF EXISTS "blood_requests_public_update" ON public.blood_requests;
CREATE POLICY "blood_requests_public_update"
  ON public.blood_requests
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "blood_requests_expired_delete" ON public.blood_requests;
CREATE POLICY "blood_requests_expired_delete"
  ON public.blood_requests
  FOR DELETE
  TO anon, authenticated
  USING (
    COALESCE(needed_by, created_at) + interval '24 hours' < now()
    OR auth.role() = 'authenticated'
  );

-- ২৪ ঘন্টা পেরিয়ে গেলে স্বয়ংক্রিয়ভাবে মুছে ফেলার ফাংশন ও ট্রিগার
CREATE OR REPLACE FUNCTION public.cleanup_expired_blood_requests()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  DELETE FROM public.blood_requests
  WHERE COALESCE(needed_by, created_at) + interval '24 hours' < now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cleanup_expired_blood_requests ON public.blood_requests;
CREATE TRIGGER trg_cleanup_expired_blood_requests
  AFTER INSERT ON public.blood_requests
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.cleanup_expired_blood_requests();

-- রক্তদাতাদের তালিকা সবার দেখার অনুমতি (রক্তের প্রয়োজনে নাম্বার ও প্রোফাইল দেখানোর জন্য)
ALTER TABLE public.blood_donors ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "blood_donors_public_select" ON public.blood_donors;
CREATE POLICY "blood_donors_public_select"
  ON public.blood_donors
  FOR SELECT
  TO anon, authenticated
  USING (true);
