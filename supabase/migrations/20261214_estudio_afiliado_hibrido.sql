-- Estúdio IA híbrido: rascunho do afiliado, cota diária do Claude Haiku e RLS do dono.
-- Idempotente. O app grava com SUPABASE_SERVICE_ROLE_KEY (o service role ignora RLS).

ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS stripe_account_id text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS public.lojas_rascunho (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  afiliado_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'rascunho'
    CHECK (status IN ('rascunho', 'pronta_para_cliente', 'ativa')),
  valor_implantacao numeric NOT NULL DEFAULT 300.00,
  tipo_dominio text NOT NULL DEFAULT 'subdominio',
  subdominio text NOT NULL DEFAULT '',
  dominio_proprio text NOT NULL DEFAULT '',
  whatsapp_loja text NOT NULL DEFAULT '',
  chave_pix text NOT NULL DEFAULT '',
  dados_vitrine jsonb NOT NULL DEFAULT '{}'::jsonb,
  refinamentos_claude_hoje integer NOT NULL DEFAULT 0,
  stripe_subscription_id text NOT NULL DEFAULT '',
  stripe_customer_id text NOT NULL DEFAULT '',
  site_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS afiliado_id uuid;
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'rascunho';
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS valor_implantacao numeric NOT NULL DEFAULT 300.00;
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS tipo_dominio text NOT NULL DEFAULT 'subdominio';
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS subdominio text NOT NULL DEFAULT '';
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS dominio_proprio text NOT NULL DEFAULT '';
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS whatsapp_loja text NOT NULL DEFAULT '';
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS chave_pix text NOT NULL DEFAULT '';
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS dados_vitrine jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS refinamentos_claude_hoje integer NOT NULL DEFAULT 0;
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS stripe_subscription_id text NOT NULL DEFAULT '';
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS stripe_customer_id text NOT NULL DEFAULT '';
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS site_id uuid;
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

UPDATE public.lojas_rascunho
SET status = 'pronta_para_cliente'
WHERE status = 'aguardando_pagamento';

DO $$
DECLARE
  nome text;
BEGIN
  FOR nome IN
    SELECT con.conname
    FROM pg_constraint con
    WHERE con.conrelid = 'public.lojas_rascunho'::regclass
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE public.lojas_rascunho DROP CONSTRAINT %I', nome);
  END LOOP;
END $$;

ALTER TABLE public.lojas_rascunho
  ADD CONSTRAINT lojas_rascunho_status_check
  CHECK (status IN ('rascunho', 'pronta_para_cliente', 'ativa'));

CREATE INDEX IF NOT EXISTS lojas_rascunho_afiliado_idx
  ON public.lojas_rascunho (afiliado_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.loja_claude_uso (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  afiliado_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS loja_claude_uso_dia_idx
  ON public.loja_claude_uso (afiliado_id, created_at DESC);

ALTER TABLE public.lojas_rascunho ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loja_claude_uso ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS lojas_rascunho_select_dono ON public.lojas_rascunho;
CREATE POLICY lojas_rascunho_select_dono
  ON public.lojas_rascunho
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.afiliados a
      WHERE a.id = lojas_rascunho.afiliado_id
        AND a.user_id = auth.uid()
    )
  );

COMMENT ON TABLE public.lojas_rascunho IS
  'Rascunho do Estúdio IA. O afiliado autenticado só lê os próprios. O servidor grava com service role.';
COMMENT ON COLUMN public.lojas_rascunho.refinamentos_claude_hoje IS
  'Acabamentos Claude Haiku já usados neste rascunho no dia corrente do afiliado.';
