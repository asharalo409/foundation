-- Notice Board Reactions (পছন্দ, ভালোবাসা, সহমর্মিতা, দোয়া, অভিনন্দন)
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
  ON public.notice_reactions
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS notice_reactions_insert_own ON public.notice_reactions;
CREATE POLICY notice_reactions_insert_own
  ON public.notice_reactions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    member_id = public.current_member_id()
  );

DROP POLICY IF EXISTS notice_reactions_delete_own ON public.notice_reactions;
CREATE POLICY notice_reactions_delete_own
  ON public.notice_reactions
  FOR DELETE
  TO authenticated
  USING (
    member_id = public.current_member_id()
  );
