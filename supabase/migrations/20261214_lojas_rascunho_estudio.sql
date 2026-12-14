-- Estúdio IA do afiliado: rascunho da loja, cota diária do Claude e conta Stripe do parceiro.
-- Idempotente. O app lê e grava só com service role.

ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS stripe_account_id text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS public.lojas_rascunho (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  afiliado_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'rascunho'
    CHECK (status IN ('rascunho', 'aguardando_pagamento', 'ativa')),
  valor_implantacao numeric NOT NULL DEFAULT 300,
  tipo_dominio text NOT NULL DEFAULT 'subdominio'
    CHECK (tipo_dominio IN ('subdominio', 'proprio')),
  subdominio text NOT NULL DEFAULT '',
  dominio_proprio text NOT NULL DEFAULT '',
  whatsapp_loja text NOT NULL DEFAULT '',
  chave_pix text NOT NULL DEFAULT '',
  stripe_subscription_id text NOT NULL DEFAULT '',
  stripe_customer_id text NOT NULL DEFAULT '',
  dados_vitrine jsonb NOT NULL DEFAULT '{}'::jsonb,
  site_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS afiliado_id uuid;
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'rascunho';
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS valor_implantacao numeric NOT NULL DEFAULT 300;
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS tipo_dominio text NOT NULL DEFAULT 'subdominio';
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS subdominio text NOT NULL DEFAULT '';
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS dominio_proprio text NOT NULL DEFAULT '';
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS whatsapp_loja text NOT NULL DEFAULT '';
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS chave_pix text NOT NULL DEFAULT '';
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS stripe_subscription_id text NOT NULL DEFAULT '';
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS stripe_customer_id text NOT NULL DEFAULT '';
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS dados_vitrine jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS site_id uuid;
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.lojas_rascunho ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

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

COMMENT ON TABLE public.lojas_rascunho IS
  'Rascunho de loja criado pelo afiliado no Estúdio IA, até o lojista pagar.';
