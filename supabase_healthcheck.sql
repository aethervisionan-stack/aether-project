-- ============================================================================
-- Vitrine SaaS — supabase_healthcheck.sql
-- One-shot idempotent schema + RLS fix for production.
-- Apply in Supabase SQL Editor (or CLI). Safe to re-run.
--
-- Covers tables/columns used by:
--   affiliate signup + prévia ?ref=
--   Stripe R$70 checkout (ref_code) + webhooks
--   partner_commissions R$20 eternal credit
--   Asaas wallet in conteudo_json (no extra table)
--   afiliados chat / perfil / saques / VIP
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 0) public.sites — columns the app reads/writes (table usually pre-exists)
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.sites') IS NULL THEN
    RAISE NOTICE 'public.sites missing — create base sites table before affiliates.';
  END IF;
END $$;

ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS nome_empresa text NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS dominio text NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS whatsapp text NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS cidade text NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS estilo text NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS conteudo_json jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS imagens_urls jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS status_pagamento text NOT NULL DEFAULT 'pendente';
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS owner_id uuid;
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS owner_email text;
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS owner_phone text;
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS slug text;
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS pix_tipo text NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS pix_chave text NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS pix_titular_nome text NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS pix_cidade text NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS banner_url text NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS cover_url text NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS background_video_url text NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS background_poster_url text NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS background_type text NOT NULL DEFAULT '';
-- 4K banner and live background also live in conteudo_json.config.
-- These columns mirror that block when the healthcheck has been applied.

CREATE INDEX IF NOT EXISTS sites_status_pagamento_idx
  ON public.sites (status_pagamento);
CREATE INDEX IF NOT EXISTS sites_owner_id_idx
  ON public.sites (owner_id);
CREATE INDEX IF NOT EXISTS sites_previa_slug_idx
  ON public.sites ((conteudo_json->>'previa_slug'))
  WHERE lower(coalesce(status_pagamento, '')) IN ('preview', 'previa');
CREATE INDEX IF NOT EXISTS sites_afiliado_ref_idx
  ON public.sites ((conteudo_json->>'afiliado_ref'));
CREATE UNIQUE INDEX IF NOT EXISTS sites_slug_unique_idx
  ON public.sites (slug)
  WHERE slug IS NOT NULL AND btrim(slug) <> '';
CREATE INDEX IF NOT EXISTS sites_slug_idx
  ON public.sites (slug);

-- ---------------------------------------------------------------------------
-- 1) public.afiliados (+ saques) — 20260322 + VIP + indicação + perfil
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.afiliados (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  codigo text NOT NULL UNIQUE,
  email text NOT NULL DEFAULT '',
  pix_tipo text NOT NULL DEFAULT '',
  pix_chave text NOT NULL DEFAULT '',
  vip_resgates jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT afiliados_codigo_len CHECK (char_length(codigo) >= 3),
  CONSTRAINT afiliados_pix_tipo_check CHECK (
    pix_tipo = '' OR pix_tipo IN ('cpf', 'email', 'telefone', 'aleatoria')
  )
);

ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS codigo text;
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS email text NOT NULL DEFAULT '';
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS pix_tipo text NOT NULL DEFAULT '';
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS pix_chave text NOT NULL DEFAULT '';
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS vip_resgates jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Indicação de parceiros (20260325) + sub-afiliado 10% (20260409)
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS indicado_por_codigo text;
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS indicado_por_user_id uuid;
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS referred_by text;
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS ganhos_rede integer NOT NULL DEFAULT 0;
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS extrato_rede jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Perfil executivo (20260328)
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS nome text NOT NULL DEFAULT '';
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS sobrenome text NOT NULL DEFAULT '';
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS avatar_url text NOT NULL DEFAULT '';
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS bio_curta text NOT NULL DEFAULT '';
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS cidade_estado text NOT NULL DEFAULT '';
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS whatsapp text NOT NULL DEFAULT '';

UPDATE public.afiliados SET email = '' WHERE email IS NULL;
UPDATE public.afiliados SET pix_tipo = '' WHERE pix_tipo IS NULL;
UPDATE public.afiliados SET pix_chave = '' WHERE pix_chave IS NULL;
UPDATE public.afiliados SET vip_resgates = '[]'::jsonb WHERE vip_resgates IS NULL;
UPDATE public.afiliados SET ganhos_rede = 0 WHERE ganhos_rede IS NULL;
UPDATE public.afiliados SET extrato_rede = '[]'::jsonb WHERE extrato_rede IS NULL;
UPDATE public.afiliados SET nome = '' WHERE nome IS NULL;
UPDATE public.afiliados SET sobrenome = '' WHERE sobrenome IS NULL;
UPDATE public.afiliados SET avatar_url = '' WHERE avatar_url IS NULL;
UPDATE public.afiliados SET bio_curta = '' WHERE bio_curta IS NULL;
UPDATE public.afiliados SET cidade_estado = '' WHERE cidade_estado IS NULL;
UPDATE public.afiliados SET whatsapp = '' WHERE whatsapp IS NULL;
UPDATE public.afiliados SET created_at = now() WHERE created_at IS NULL;
UPDATE public.afiliados SET updated_at = now() WHERE updated_at IS NULL;

CREATE INDEX IF NOT EXISTS afiliados_codigo_idx ON public.afiliados (codigo);
CREATE INDEX IF NOT EXISTS afiliados_user_id_idx ON public.afiliados (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS afiliados_user_id_uidx ON public.afiliados (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS afiliados_codigo_uidx ON public.afiliados (codigo);
CREATE INDEX IF NOT EXISTS afiliados_indicado_por_codigo_idx
  ON public.afiliados (indicado_por_codigo);
CREATE INDEX IF NOT EXISTS afiliados_indicado_por_user_id_idx
  ON public.afiliados (indicado_por_user_id);
CREATE INDEX IF NOT EXISTS afiliados_referred_by_idx
  ON public.afiliados (referred_by);

CREATE TABLE IF NOT EXISTS public.afiliado_saques (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  afiliado_id uuid NOT NULL REFERENCES public.afiliados (id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  codigo text NOT NULL,
  valor_centavos integer NOT NULL CHECK (valor_centavos > 0),
  pix_tipo text NOT NULL DEFAULT '',
  pix_chave text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'solicitado'
    CHECK (status IN ('solicitado', 'pago', 'cancelado')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.afiliado_saques ADD COLUMN IF NOT EXISTS afiliado_id uuid;
ALTER TABLE public.afiliado_saques ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.afiliado_saques ADD COLUMN IF NOT EXISTS codigo text;
ALTER TABLE public.afiliado_saques ADD COLUMN IF NOT EXISTS valor_centavos integer;
ALTER TABLE public.afiliado_saques ADD COLUMN IF NOT EXISTS pix_tipo text NOT NULL DEFAULT '';
ALTER TABLE public.afiliado_saques ADD COLUMN IF NOT EXISTS pix_chave text NOT NULL DEFAULT '';
ALTER TABLE public.afiliado_saques ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'solicitado';
ALTER TABLE public.afiliado_saques ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS afiliado_saques_user_idx
  ON public.afiliado_saques (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS afiliado_saques_status_idx
  ON public.afiliado_saques (status);

ALTER TABLE public.afiliados ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.afiliado_saques ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS afiliados_select_own ON public.afiliados;
CREATE POLICY afiliados_select_own ON public.afiliados
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS afiliados_insert_own ON public.afiliados;
CREATE POLICY afiliados_insert_own ON public.afiliados
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS afiliados_update_own ON public.afiliados;
CREATE POLICY afiliados_update_own ON public.afiliados
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS afiliado_saques_select_own ON public.afiliado_saques;
CREATE POLICY afiliado_saques_select_own ON public.afiliado_saques
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS afiliado_saques_insert_own ON public.afiliado_saques;
CREATE POLICY afiliado_saques_insert_own ON public.afiliado_saques
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 2) partner_commissions — R$20 eternal (20260329)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.partner_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id text NOT NULL,
  ref_code text NOT NULL,
  site_id text NOT NULL DEFAULT '',
  stripe_subscription_id text NOT NULL DEFAULT '',
  valor_centavos integer NOT NULL DEFAULT 2000
    CHECK (valor_centavos > 0),
  status text NOT NULL DEFAULT 'pendente_garantia'
    CHECK (status IN ('pendente_garantia', 'liberado', 'solicitado', 'pago', 'cancelado')),
  saque_id uuid REFERENCES public.afiliado_saques (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  available_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  CONSTRAINT partner_commissions_invoice_uidx UNIQUE (invoice_id)
);

ALTER TABLE public.partner_commissions ADD COLUMN IF NOT EXISTS invoice_id text;
ALTER TABLE public.partner_commissions ADD COLUMN IF NOT EXISTS ref_code text;
ALTER TABLE public.partner_commissions ADD COLUMN IF NOT EXISTS site_id text NOT NULL DEFAULT '';
ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS stripe_subscription_id text NOT NULL DEFAULT '';
ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS valor_centavos integer NOT NULL DEFAULT 2000;
ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pendente_garantia';
ALTER TABLE public.partner_commissions ADD COLUMN IF NOT EXISTS saque_id uuid;
ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS available_at timestamptz;
ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS commission_type text NOT NULL DEFAULT 'affiliate_commission';
ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS net_affiliate_commission_cents integer;
ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS source_ref_code text;

UPDATE public.partner_commissions
SET available_at = COALESCE(available_at, created_at)
WHERE available_at IS NULL;

UPDATE public.partner_commissions
SET commission_type = 'affiliate_commission'
WHERE commission_type IS NULL OR BTRIM(commission_type) = '';

ALTER TABLE public.partner_commissions
  ALTER COLUMN available_at SET DEFAULT (now() + interval '7 days');

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'partner_commissions'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%status%'
  LOOP
    EXECUTE format(
      'ALTER TABLE public.partner_commissions DROP CONSTRAINT IF EXISTS %I',
      r.conname
    );
  END LOOP;
END $$;

ALTER TABLE public.partner_commissions
  DROP CONSTRAINT IF EXISTS partner_commissions_status_check;

ALTER TABLE public.partner_commissions
  ADD CONSTRAINT partner_commissions_status_check
  CHECK (
    status IN (
      'pendente_garantia',
      'liberado',
      'solicitado',
      'pago',
      'cancelado'
    )
  );

CREATE UNIQUE INDEX IF NOT EXISTS partner_commissions_invoice_uidx
  ON public.partner_commissions (invoice_id);
CREATE INDEX IF NOT EXISTS partner_commissions_ref_status_idx
  ON public.partner_commissions (ref_code, status, created_at DESC);
CREATE INDEX IF NOT EXISTS partner_commissions_site_idx
  ON public.partner_commissions (site_id);
CREATE INDEX IF NOT EXISTS partner_commissions_ref_available_idx
  ON public.partner_commissions (ref_code, available_at, status);
CREATE INDEX IF NOT EXISTS partner_commissions_type_ref_idx
  ON public.partner_commissions (commission_type, ref_code, created_at DESC);
CREATE INDEX IF NOT EXISTS partner_commissions_source_ref_idx
  ON public.partner_commissions (source_ref_code);

DO $$
BEGIN
  ALTER TABLE public.partner_commissions
    DROP CONSTRAINT IF EXISTS partner_commissions_commission_type_check;
  ALTER TABLE public.partner_commissions
    ADD CONSTRAINT partner_commissions_commission_type_check
    CHECK (
      commission_type IN ('affiliate_commission', 'sub_affiliate_bonus')
    );
EXCEPTION
  WHEN others THEN NULL;
END $$;

ALTER TABLE public.partner_commissions ENABLE ROW LEVEL SECURITY;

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

-- ---------------------------------------------------------------------------
-- 3) afiliados_chat_mensagens — 20260326
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.afiliados_chat_mensagens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  afiliado_codigo text NOT NULL,
  autor_nome text NOT NULL,
  nivel_vip integer NOT NULL DEFAULT 1,
  mensagem text NOT NULL,
  destaque_venda boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT afiliados_chat_mensagens_nivel_vip_check CHECK (
    nivel_vip >= 1 AND nivel_vip <= 7
  ),
  CONSTRAINT afiliados_chat_mensagens_mensagem_len CHECK (
    char_length(mensagem) >= 1 AND char_length(mensagem) <= 400
  )
);

ALTER TABLE public.afiliados_chat_mensagens ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.afiliados_chat_mensagens
  ADD COLUMN IF NOT EXISTS afiliado_codigo text;
ALTER TABLE public.afiliados_chat_mensagens ADD COLUMN IF NOT EXISTS autor_nome text;
ALTER TABLE public.afiliados_chat_mensagens
  ADD COLUMN IF NOT EXISTS nivel_vip integer NOT NULL DEFAULT 1;
ALTER TABLE public.afiliados_chat_mensagens ADD COLUMN IF NOT EXISTS mensagem text;
ALTER TABLE public.afiliados_chat_mensagens
  ADD COLUMN IF NOT EXISTS destaque_venda boolean NOT NULL DEFAULT false;
ALTER TABLE public.afiliados_chat_mensagens
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now());

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'afiliados_chat_mensagens_user_id_fkey'
  ) THEN
    ALTER TABLE public.afiliados_chat_mensagens
      ADD CONSTRAINT afiliados_chat_mensagens_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users (id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS afiliados_chat_mensagens_created_at_idx
  ON public.afiliados_chat_mensagens (created_at DESC);
CREATE INDEX IF NOT EXISTS afiliados_chat_mensagens_user_id_idx
  ON public.afiliados_chat_mensagens (user_id);

ALTER TABLE public.afiliados_chat_mensagens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS afiliados_chat_select_authenticated ON public.afiliados_chat_mensagens;
CREATE POLICY afiliados_chat_select_authenticated ON public.afiliados_chat_mensagens
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS afiliados_chat_insert_authenticated ON public.afiliados_chat_mensagens;
CREATE POLICY afiliados_chat_insert_authenticated ON public.afiliados_chat_mensagens
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 4) public.sites RLS + storage (see also 20260405_sites_rls_and_storage.sql)
-- ---------------------------------------------------------------------------
ALTER TABLE IF EXISTS public.sites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sites_public_select_vitrine ON public.sites;
CREATE POLICY sites_public_select_vitrine ON public.sites
  FOR SELECT
  USING (
    lower(coalesce(status_pagamento, '')) IN (
      'ativo', 'active', 'paid', 'pago', 'preview', 'previa'
    )
  );

DROP POLICY IF EXISTS sites_owner_select ON public.sites;
CREATE POLICY sites_owner_select ON public.sites
  FOR SELECT TO authenticated
  USING (owner_id IS NOT NULL AND auth.uid() = owner_id);

DROP POLICY IF EXISTS sites_owner_insert ON public.sites;
CREATE POLICY sites_owner_insert ON public.sites
  FOR INSERT TO authenticated
  WITH CHECK (owner_id IS NOT NULL AND auth.uid() = owner_id);

DROP POLICY IF EXISTS sites_owner_update ON public.sites;
CREATE POLICY sites_owner_update ON public.sites
  FOR UPDATE TO authenticated
  USING (owner_id IS NOT NULL AND auth.uid() = owner_id)
  WITH CHECK (owner_id IS NOT NULL AND auth.uid() = owner_id);

DROP POLICY IF EXISTS sites_owner_delete ON public.sites;
CREATE POLICY sites_owner_delete ON public.sites
  FOR DELETE TO authenticated
  USING (owner_id IS NOT NULL AND auth.uid() = owner_id);

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'site-images',
  'site-images',
  true,
  26214400,
  ARRAY[
    'image/jpeg','image/png','image/webp','image/gif','image/avif',
    'video/mp4','video/webm'
  ]::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS site_images_public_read ON storage.objects;
CREATE POLICY site_images_public_read ON storage.objects
  FOR SELECT USING (bucket_id = 'site-images');

DROP POLICY IF EXISTS site_images_owner_insert ON storage.objects;
CREATE POLICY site_images_owner_insert ON storage.objects
  FOR INSERT TO authenticated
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
  FOR UPDATE TO authenticated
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
  FOR DELETE TO authenticated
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
-- 5) Diagnostic view — run after apply to confirm presence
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
