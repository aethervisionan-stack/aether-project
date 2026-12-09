-- ============================================================================
-- MyStore / mynewstore.com.br — RLS for sites + Storage policies
-- Idempotent. Apply via Supabase CLI or SQL Editor (Dashboard → SQL).
--
-- Model notes:
--   • "stores" = public.sites (vitrine / loja)
--   • products/services live in sites.conteudo_json (no separate tables)
--   • orders/appointments are API/in-memory or Stripe — not Postgres tables
--   • profiles ≈ auth.users + public.afiliados (already RLS'd)
-- API routes use SUPABASE_SERVICE_ROLE_KEY (bypasses RLS). These policies
-- protect anon/authenticated direct PostgREST access.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) public.sites — vitrine pública + dono autenticado
-- ---------------------------------------------------------------------------
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS owner_id uuid;
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS owner_email text;
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS status_pagamento text NOT NULL DEFAULT 'pendente';

CREATE INDEX IF NOT EXISTS sites_owner_id_idx ON public.sites (owner_id);
CREATE INDEX IF NOT EXISTS sites_status_pagamento_idx
  ON public.sites (status_pagamento);

ALTER TABLE public.sites ENABLE ROW LEVEL SECURITY;

-- Public storefront / prévia: active + preview only (catalog lives in JSON)
DROP POLICY IF EXISTS sites_public_select_vitrine ON public.sites;
CREATE POLICY sites_public_select_vitrine ON public.sites
  FOR SELECT
  USING (
    lower(coalesce(status_pagamento, '')) IN (
      'ativo',
      'active',
      'paid',
      'pago',
      'preview',
      'previa'
    )
  );

-- Owner can always read own stores (including pendente / draft)
DROP POLICY IF EXISTS sites_owner_select ON public.sites;
CREATE POLICY sites_owner_select ON public.sites
  FOR SELECT
  TO authenticated
  USING (
    owner_id IS NOT NULL
    AND auth.uid() = owner_id
  );

-- Owner claim / create linked to auth.uid()
DROP POLICY IF EXISTS sites_owner_insert ON public.sites;
CREATE POLICY sites_owner_insert ON public.sites
  FOR INSERT
  TO authenticated
  WITH CHECK (
    owner_id IS NOT NULL
    AND auth.uid() = owner_id
  );

-- Owner update — cannot rewrite owner_id to another user
DROP POLICY IF EXISTS sites_owner_update ON public.sites;
CREATE POLICY sites_owner_update ON public.sites
  FOR UPDATE
  TO authenticated
  USING (
    owner_id IS NOT NULL
    AND auth.uid() = owner_id
  )
  WITH CHECK (
    owner_id IS NOT NULL
    AND auth.uid() = owner_id
  );

DROP POLICY IF EXISTS sites_owner_delete ON public.sites;
CREATE POLICY sites_owner_delete ON public.sites
  FOR DELETE
  TO authenticated
  USING (
    owner_id IS NOT NULL
    AND auth.uid() = owner_id
  );

COMMENT ON POLICY sites_public_select_vitrine ON public.sites IS
  'Vitrine/prévia pública: só lojas ativas ou preview.';
COMMENT ON POLICY sites_owner_update ON public.sites IS
  'Lojista só altera a própria loja (auth.uid() = owner_id).';

-- ---------------------------------------------------------------------------
-- 2) Harden affiliate tables (reaffirm — safe if already applied)
-- ---------------------------------------------------------------------------
ALTER TABLE IF EXISTS public.afiliados ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.afiliado_saques ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.partner_commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.afiliados_chat_mensagens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS afiliados_select_own ON public.afiliados;
CREATE POLICY afiliados_select_own ON public.afiliados
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS afiliados_insert_own ON public.afiliados;
CREATE POLICY afiliados_insert_own ON public.afiliados
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS afiliados_update_own ON public.afiliados;
CREATE POLICY afiliados_update_own ON public.afiliados
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS afiliado_saques_select_own ON public.afiliado_saques;
CREATE POLICY afiliado_saques_select_own ON public.afiliado_saques
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS afiliado_saques_insert_own ON public.afiliado_saques;
CREATE POLICY afiliado_saques_insert_own ON public.afiliado_saques
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS partner_commissions_select_own ON public.partner_commissions;
CREATE POLICY partner_commissions_select_own ON public.partner_commissions
  FOR SELECT USING (
    EXISTS (
      SELECT 1
      FROM public.afiliados a
      WHERE a.codigo = partner_commissions.ref_code
        AND a.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS afiliados_chat_select_authenticated ON public.afiliados_chat_mensagens;
CREATE POLICY afiliados_chat_select_authenticated ON public.afiliados_chat_mensagens
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS afiliados_chat_insert_authenticated ON public.afiliados_chat_mensagens;
CREATE POLICY afiliados_chat_insert_authenticated ON public.afiliados_chat_mensagens
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 3) Storage bucket site-images — public read, auth write to own folder
-- Preferred paths:
--   {auth.uid()}/sites/{siteId}/…
--   afiliados/{auth.uid()}/…
-- Service role (API) bypasses these policies.
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'site-images',
  'site-images',
  true,
  26214400,
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif',
    'video/mp4',
    'video/webm'
  ]::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS site_images_public_read ON storage.objects;
CREATE POLICY site_images_public_read ON storage.objects
  FOR SELECT
  USING (bucket_id = 'site-images');

DROP POLICY IF EXISTS site_images_owner_insert ON storage.objects;
CREATE POLICY site_images_owner_insert ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'site-images'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR (
        (storage.foldername(name))[1] = 'afiliados'
        AND (storage.foldername(name))[2] = auth.uid()::text
      )
    )
  );

DROP POLICY IF EXISTS site_images_owner_update ON storage.objects;
CREATE POLICY site_images_owner_update ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'site-images'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR (
        (storage.foldername(name))[1] = 'afiliados'
        AND (storage.foldername(name))[2] = auth.uid()::text
      )
    )
  )
  WITH CHECK (
    bucket_id = 'site-images'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR (
        (storage.foldername(name))[1] = 'afiliados'
        AND (storage.foldername(name))[2] = auth.uid()::text
      )
    )
  );

DROP POLICY IF EXISTS site_images_owner_delete ON storage.objects;
CREATE POLICY site_images_owner_delete ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'site-images'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR (
        (storage.foldername(name))[1] = 'afiliados'
        AND (storage.foldername(name))[2] = auth.uid()::text
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 4) Diagnostic
-- ---------------------------------------------------------------------------
SELECT
  c.relname AS table_name,
  CASE WHEN c.relrowsecurity THEN 'RLS on' ELSE 'RLS off' END AS rls
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND c.relname IN (
    'sites',
    'afiliados',
    'afiliado_saques',
    'partner_commissions',
    'afiliados_chat_mensagens'
  )
ORDER BY 1;
