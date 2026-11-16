-- মানবসেবা ফাউন্ডেশন: মনোনীত থিম এডিটর ও ইভেন্ট ক্যালেন্ডার RSVP সহায়তা
-- মনোনীত সদস্যদের জন্য নিরাপদ থিম আপডেট RPC
CREATE OR REPLACE FUNCTION public.save_delegated_theme(
  p_bg text,
  p_font text,
  p_palette text,
  p_glass text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.members;
  v_editors jsonb;
  v_allowed boolean := false;
BEGIN
  SELECT * INTO v_member
  FROM public.members
  WHERE auth_user_id = auth.uid()
    AND coalesce(is_active, true) = true
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'অনুমোদিত সদস্য নন';
  END IF;

  IF public.member_has_perm('manage_theme') OR public.member_has_perm('manage_settings') THEN
    v_allowed := true;
  ELSE
    SELECT coalesce(features->'theme_editors', '[]'::jsonb)
    INTO v_editors
    FROM public.settings
    WHERE id = 1;

    IF v_editors ? (v_member.id::text) THEN
      v_allowed := true;
    END IF;
  END IF;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'থিম পরিবর্তনের অনুমতি নেই';
  END IF;

  UPDATE public.settings
  SET
    ui_bg = p_bg,
    ui_font = p_font,
    ui_palette = p_palette,
    ui_glass = p_glass
  WHERE id = 1;

  RETURN true;
END;
$$;

-- ইভেন্টে সদস্যদের নিজেদের RSVP (যোগদানের আগ্রহ) সংরক্ষণের অনুমতি
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'attendance'
  ) THEN
    DROP POLICY IF EXISTS "attendance_member_self_rsvp" ON public.attendance;
    CREATE POLICY "attendance_member_self_rsvp"
      ON public.attendance
      FOR ALL
      TO authenticated
      USING (member_id = public.current_member_id())
      WITH CHECK (member_id = public.current_member_id());
  END IF;
END $$;
