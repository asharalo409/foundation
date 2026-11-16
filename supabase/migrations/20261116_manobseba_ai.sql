-- ============================================================================
-- MANOBSEBA AI — SUPABASE POSTGRESQL MIGRATION & RLS SECURITY POLICIES
-- Preserves all existing foundation tables and adds AI, Vision Ledger,
-- Legacy 50-Member Import, Account Linking, Monthly Dues & Audit Logs.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. SAFE NON-DESTRUCTIVE EXTENSIONS TO EXISTING TABLES
-- ----------------------------------------------------------------------------
ALTER TABLE IF EXISTS public.members
  ADD COLUMN IF NOT EXISTS fee_tier text,
  ADD COLUMN IF NOT EXISTS historical_note text,
  ADD COLUMN IF NOT EXISTS legacy_imported boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS idx_members_member_code_unique
  ON public.members (member_code)
  WHERE member_code IS NOT NULL AND length(trim(member_code)) > 0;

CREATE SEQUENCE IF NOT EXISTS public.member_code_seq START WITH 1001 INCREMENT BY 1;

CREATE OR REPLACE FUNCTION public.assign_member_code()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  next_num bigint;
BEGIN
  IF NEW.member_code IS NULL OR length(trim(NEW.member_code)) = 0 THEN
    next_num := nextval('public.member_code_seq');
    NEW.member_code := 'MSF-' || lpad(next_num::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'members'
  ) THEN
    DROP TRIGGER IF EXISTS trg_assign_member_code ON public.members;
    CREATE TRIGGER trg_assign_member_code
      BEFORE INSERT ON public.members
      FOR EACH ROW
      EXECUTE FUNCTION public.assign_member_code();
  END IF;
END $$;

ALTER TABLE IF EXISTS public.donations
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS is_historical boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS source_document_id uuid,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS recorded_by uuid;

ALTER TABLE IF EXISTS public.expenses
  ADD COLUMN IF NOT EXISTS project_id uuid,
  ADD COLUMN IF NOT EXISTS is_historical boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS source_document_id uuid,
  ADD COLUMN IF NOT EXISTS recorded_by uuid;

ALTER TABLE IF EXISTS public.monthly_fees
  ADD COLUMN IF NOT EXISTS source_document_id uuid,
  ADD COLUMN IF NOT EXISTS is_partial boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS notes text;

-- ----------------------------------------------------------------------------
-- 2. ROLE & PERMISSION HELPER FUNCTIONS (SECURITY DEFINER, SAFE FOR RLS)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_member_row()
RETURNS public.members
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.*
  FROM public.members m
  WHERE m.auth_user_id = auth.uid()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_member_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.id
  FROM public.members m
  WHERE m.auth_user_id = auth.uid()
    AND coalesce(m.is_active, true) = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.member_has_perm(p_perm text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.members m
    JOIN public.roles r ON r.key = m.role
    WHERE m.auth_user_id = auth.uid()
      AND coalesce(m.is_active, true) = true
      AND (
        '*' = ANY(r.perms)
        OR p_perm = ANY(r.perms)
        OR (p_perm = 'view_all_finance' AND m.role IN ('admin', 'president', 'general_secretary', 'cashier'))
        OR (p_perm = 'manage_ai' AND m.role IN ('admin', 'president', 'general_secretary', 'cashier'))
      )
  );
$$;

-- ----------------------------------------------------------------------------
-- 3. AI CONVERSATIONS & MESSAGES (PRIVATE PER AUTH USER)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid NOT NULL,
  member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  title text NOT NULL DEFAULT 'নতুন কথোপকথন',
  lang text NOT NULL DEFAULT 'bn',
  context_scope text NOT NULL DEFAULT 'general',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_conversations_user
  ON public.ai_conversations (auth_user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.ai_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content text NOT NULL,
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  action_preview jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_messages_conv
  ON public.ai_messages (conversation_id, created_at ASC);

-- ----------------------------------------------------------------------------
-- 4. AI UPLOADED DOCUMENTS (HANDWRITTEN ACCOUNT BOOKS & LEGACY FILES)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_uploaded_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  uploaded_by uuid,
  member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  document_type text NOT NULL CHECK (document_type IN ('ledger_book', 'legacy_members', 'receipt', 'other')),
  file_name text,
  storage_path text,
  image_url text,
  page_number int NOT NULL DEFAULT 1,
  extracted_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  uncertain_fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  duplicate_flags jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review', 'approved', 'partially_saved', 'rejected')),
  reviewed_by uuid REFERENCES public.members(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_uploaded_documents_type_status
  ON public.ai_uploaded_documents (document_type, status, created_at DESC);

-- ----------------------------------------------------------------------------
-- 5. AI ACTION REQUESTS (CONFIRMATION GATE BEFORE DB MUTATIONS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_action_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid REFERENCES public.ai_conversations(id) ON DELETE SET NULL,
  requested_by_auth_id uuid NOT NULL,
  requested_by_member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  action_type text NOT NULL,
  target_table text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  preview_summary text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'executed', 'rejected', 'cancelled', 'failed')),
  approved_by uuid REFERENCES public.members(id) ON DELETE SET NULL,
  executed_at timestamptz,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_action_requests_status
  ON public.ai_action_requests (status, created_at DESC);

-- ----------------------------------------------------------------------------
-- 6. AI KNOWLEDGE DOCUMENTS & AI SETTINGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_knowledge_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text NOT NULL DEFAULT 'foundation_rule',
  content text NOT NULL,
  is_public boolean NOT NULL DEFAULT true,
  allowed_roles text[] NOT NULL DEFAULT '{}'::text[],
  updated_by uuid REFERENCES public.members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  assistant_name text NOT NULL DEFAULT 'মানবসেবা AI',
  default_language text NOT NULL DEFAULT 'bn',
  enable_voice boolean NOT NULL DEFAULT true,
  enable_vision boolean NOT NULL DEFAULT true,
  auto_confirm_required boolean NOT NULL DEFAULT true,
  system_prompt_extra text,
  updated_by uuid REFERENCES public.members(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.ai_settings (id, assistant_name, default_language)
VALUES (1, 'মানবসেবা AI', 'bn')
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 7. LEGACY ~50 MEMBERS IMPORT & OPENING BALANCES & MONTHLY CONTRIBUTIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.legacy_member_imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_name text NOT NULL,
  source_type text NOT NULL DEFAULT 'manual_or_ocr',
  uploaded_by uuid REFERENCES public.members(id) ON DELETE SET NULL,
  document_id uuid REFERENCES public.ai_uploaded_documents(id) ON DELETE SET NULL,
  total_records int NOT NULL DEFAULT 0,
  approved_count int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review', 'partially_approved', 'approved', 'rejected')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.legacy_member_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  import_id uuid NOT NULL REFERENCES public.legacy_member_imports(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  member_code text,
  phone text,
  email text,
  role text NOT NULL DEFAULT 'member',
  joined_at date,
  opening_balance numeric NOT NULL DEFAULT 0,
  historical_total_paid numeric NOT NULL DEFAULT 0,
  monthly_records jsonb NOT NULL DEFAULT '[]'::jsonb,
  general_donations jsonb NOT NULL DEFAULT '[]'::jsonb,
  matched_member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  duplicate_reason text,
  approval_status text NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending', 'approved', 'merged', 'rejected')),
  approved_by uuid REFERENCES public.members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legacy_member_records_import
  ON public.legacy_member_records (import_id, approval_status);

CREATE TABLE IF NOT EXISTS public.member_opening_balances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  as_of_date date NOT NULL DEFAULT current_date,
  total_historical_paid numeric NOT NULL DEFAULT 0,
  total_historical_due numeric NOT NULL DEFAULT 0,
  historical_months_summary text,
  notes text,
  source_document_id uuid REFERENCES public.ai_uploaded_documents(id) ON DELETE SET NULL,
  created_by uuid REFERENCES public.members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (member_id, as_of_date)
);

CREATE TABLE IF NOT EXISTS public.monthly_member_contributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  contribution_year int NOT NULL CHECK (contribution_year BETWEEN 1990 AND 2100),
  contribution_month int NOT NULL CHECK (contribution_month BETWEEN 1 AND 12),
  expected_amount numeric NOT NULL DEFAULT 0 CHECK (expected_amount >= 0),
  paid_amount numeric NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  payment_date date,
  payment_method text,
  trx_id text,
  note text,
  is_historical boolean NOT NULL DEFAULT false,
  source_document_id uuid REFERENCES public.ai_uploaded_documents(id) ON DELETE SET NULL,
  recorded_by uuid REFERENCES public.members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_monthly_member_contributions_lookup
  ON public.monthly_member_contributions (member_id, contribution_year, contribution_month);

-- ----------------------------------------------------------------------------
-- 8. MEMBER ACCOUNT LINKING (EXISTING MEMBER CODE + EMAIL/PHONE -> ADMIN APPROVAL)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.member_account_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid NOT NULL,
  email text,
  phone text,
  requested_member_code text NOT NULL,
  requested_name text,
  matched_member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  verification_notes text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES public.members(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_member_account_links_status
  ON public.member_account_links (status, created_at DESC);

-- Admin RPC to approve a member account link cleanly and prevent unauthorized role edits
CREATE OR REPLACE FUNCTION public.approve_member_account_link(p_link_id uuid, p_member_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_link public.member_account_links;
  v_admin_id uuid;
BEGIN
  IF NOT public.member_has_perm('manage_members') THEN
    RAISE EXCEPTION 'অনুমতি নেই';
  END IF;

  v_admin_id := public.current_member_id();
  SELECT * INTO v_link FROM public.member_account_links WHERE id = p_link_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'লিংক অনুরোধ পাওয়া যায়নি';
  END IF;

  UPDATE public.members
  SET auth_user_id = v_link.auth_user_id,
      email = coalesce(nullif(email, ''), v_link.email),
      phone = coalesce(nullif(phone, ''), v_link.phone),
      updated_at = now()
  WHERE id = p_member_id;

  UPDATE public.member_account_links
  SET matched_member_id = p_member_id,
      status = 'approved',
      reviewed_by = v_admin_id,
      reviewed_at = now()
  WHERE id = p_link_id;

  INSERT INTO public.audit_logs (
    actor_auth_id, actor_member_id, action, entity_table, entity_id, after_data, source
  ) VALUES (
    auth.uid(), v_admin_id, 'approve_member_account_link', 'member_account_links', p_link_id::text,
    jsonb_build_object('member_id', p_member_id, 'auth_user_id', v_link.auth_user_id), 'admin_rpc'
  );

  RETURN true;
END;
$$;

-- ----------------------------------------------------------------------------
-- 9. AUDIT LOGS (IMMUTABLE TRAIL FOR ALL AI / FINANCIAL / ADMIN CHANGES)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_auth_id uuid,
  actor_member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  actor_name text,
  actor_role text,
  action text NOT NULL,
  entity_table text,
  entity_id text,
  before_data jsonb,
  after_data jsonb,
  source text NOT NULL DEFAULT 'ai',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created
  ON public.audit_logs (created_at DESC);

-- ----------------------------------------------------------------------------
-- 10. ENABLE RLS & STRICT POLICIES
-- ----------------------------------------------------------------------------
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_uploaded_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_action_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_knowledge_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.legacy_member_imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.legacy_member_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_opening_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_member_contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_account_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ai_conversations: strict owner isolation
DROP POLICY IF EXISTS ai_conv_owner ON public.ai_conversations;
CREATE POLICY ai_conv_owner ON public.ai_conversations
  FOR ALL USING (auth.uid() = auth_user_id)
  WITH CHECK (auth.uid() = auth_user_id);

-- ai_messages: strict owner isolation via parent conversation
DROP POLICY IF EXISTS ai_msg_owner ON public.ai_messages;
CREATE POLICY ai_msg_owner ON public.ai_messages
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.ai_conversations c
      WHERE c.id = conversation_id AND c.auth_user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.ai_conversations c
      WHERE c.id = conversation_id AND c.auth_user_id = auth.uid()
    )
  );

-- ai_uploaded_documents: staff with finance/member/admin perms only (plus own uploads)
DROP POLICY IF EXISTS ai_docs_read ON public.ai_uploaded_documents;
CREATE POLICY ai_docs_read ON public.ai_uploaded_documents
  FOR SELECT USING (
    uploaded_by = auth.uid()
    OR public.member_has_perm('edit_finance')
    OR public.member_has_perm('manage_members')
    OR public.member_has_perm('view_all_finance')
  );

DROP POLICY IF EXISTS ai_docs_write ON public.ai_uploaded_documents;
CREATE POLICY ai_docs_write ON public.ai_uploaded_documents
  FOR ALL USING (
    public.member_has_perm('edit_finance')
    OR public.member_has_perm('manage_members')
  )
  WITH CHECK (
    public.member_has_perm('edit_finance')
    OR public.member_has_perm('manage_members')
  );

-- ai_action_requests
DROP POLICY IF EXISTS ai_act_read ON public.ai_action_requests;
CREATE POLICY ai_act_read ON public.ai_action_requests
  FOR SELECT USING (
    requested_by_auth_id = auth.uid()
    OR public.member_has_perm('edit_finance')
    OR public.member_has_perm('manage_members')
    OR public.member_has_perm('view_all_finance')
  );

DROP POLICY IF EXISTS ai_act_insert ON public.ai_action_requests;
CREATE POLICY ai_act_insert ON public.ai_action_requests
  FOR INSERT WITH CHECK (requested_by_auth_id = auth.uid());

DROP POLICY IF EXISTS ai_act_update ON public.ai_action_requests;
CREATE POLICY ai_act_update ON public.ai_action_requests
  FOR UPDATE USING (
    requested_by_auth_id = auth.uid()
    OR public.member_has_perm('edit_finance')
    OR public.member_has_perm('manage_members')
  );

-- ai_knowledge_documents
DROP POLICY IF EXISTS ai_know_read ON public.ai_knowledge_documents;
CREATE POLICY ai_know_read ON public.ai_knowledge_documents
  FOR SELECT USING (
    is_public = true
    OR public.current_member_id() IS NOT NULL
  );

DROP POLICY IF EXISTS ai_know_write ON public.ai_knowledge_documents;
CREATE POLICY ai_know_write ON public.ai_knowledge_documents
  FOR ALL USING (public.member_has_perm('manage_settings'))
  WITH CHECK (public.member_has_perm('manage_settings'));

-- ai_settings
DROP POLICY IF EXISTS ai_set_read ON public.ai_settings;
CREATE POLICY ai_set_read ON public.ai_settings
  FOR SELECT USING (true);

DROP POLICY IF EXISTS ai_set_write ON public.ai_settings;
CREATE POLICY ai_set_write ON public.ai_settings
  FOR ALL USING (public.member_has_perm('manage_settings'))
  WITH CHECK (public.member_has_perm('manage_settings'));

-- legacy_member_imports & legacy_member_records
DROP POLICY IF EXISTS legacy_imp_staff ON public.legacy_member_imports;
CREATE POLICY legacy_imp_staff ON public.legacy_member_imports
  FOR ALL USING (
    public.member_has_perm('manage_members')
    OR public.member_has_perm('edit_finance')
  )
  WITH CHECK (
    public.member_has_perm('manage_members')
    OR public.member_has_perm('edit_finance')
  );

DROP POLICY IF EXISTS legacy_rec_staff ON public.legacy_member_records;
CREATE POLICY legacy_rec_staff ON public.legacy_member_records
  FOR ALL USING (
    public.member_has_perm('manage_members')
    OR public.member_has_perm('edit_finance')
  )
  WITH CHECK (
    public.member_has_perm('manage_members')
    OR public.member_has_perm('edit_finance')
  );

-- member_opening_balances: private to owner member or finance/admin staff
DROP POLICY IF EXISTS mob_read ON public.member_opening_balances;
CREATE POLICY mob_read ON public.member_opening_balances
  FOR SELECT USING (
    member_id = public.current_member_id()
    OR public.member_has_perm('view_all_finance')
    OR public.member_has_perm('manage_members')
  );

DROP POLICY IF EXISTS mob_write ON public.member_opening_balances;
CREATE POLICY mob_write ON public.member_opening_balances
  FOR ALL USING (
    public.member_has_perm('edit_finance')
    OR public.member_has_perm('manage_members')
  )
  WITH CHECK (
    public.member_has_perm('edit_finance')
    OR public.member_has_perm('manage_members')
  );

-- monthly_member_contributions: own data or authorized finance officer
DROP POLICY IF EXISTS mmc_read ON public.monthly_member_contributions;
CREATE POLICY mmc_read ON public.monthly_member_contributions
  FOR SELECT USING (
    member_id = public.current_member_id()
    OR public.member_has_perm('view_all_finance')
    OR public.member_has_perm('manage_members')
  );

DROP POLICY IF EXISTS mmc_write ON public.monthly_member_contributions;
CREATE POLICY mmc_write ON public.monthly_member_contributions
  FOR ALL USING (
    public.member_has_perm('edit_finance')
    OR public.member_has_perm('manage_members')
  )
  WITH CHECK (
    public.member_has_perm('edit_finance')
    OR public.member_has_perm('manage_members')
  );

-- member_account_links
DROP POLICY IF EXISTS mal_select ON public.member_account_links;
CREATE POLICY mal_select ON public.member_account_links
  FOR SELECT USING (
    auth_user_id = auth.uid()
    OR public.member_has_perm('manage_members')
  );

DROP POLICY IF EXISTS mal_insert ON public.member_account_links;
CREATE POLICY mal_insert ON public.member_account_links
  FOR INSERT WITH CHECK (auth_user_id = auth.uid());

DROP POLICY IF EXISTS mal_update ON public.member_account_links;
CREATE POLICY mal_update ON public.member_account_links
  FOR UPDATE USING (public.member_has_perm('manage_members'));

-- audit_logs: append by authenticated users (tagged with auth.uid()), readable by officers/admins
DROP POLICY IF EXISTS audit_read ON public.audit_logs;
CREATE POLICY audit_read ON public.audit_logs
  FOR SELECT USING (
    actor_auth_id = auth.uid()
    OR public.member_has_perm('view_all_finance')
    OR public.member_has_perm('manage_members')
  );

DROP POLICY IF EXISTS audit_insert ON public.audit_logs;
CREATE POLICY audit_insert ON public.audit_logs
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL AND (actor_auth_id IS NULL OR actor_auth_id = auth.uid())
  );
