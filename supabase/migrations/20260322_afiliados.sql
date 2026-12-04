-- ============================================================================
-- Vitrine — Sistema de Afiliados / Parceiros
-- Aplicar no Supabase SQL Editor (ou via CLI) se as tabelas ainda não existirem.
-- Idempotente: CREATE IF NOT EXISTS + ADD COLUMN IF NOT EXISTS para schemas parciais.
-- O app também grava afiliado_ref / comissão em sites.conteudo_json como fallback.
--
-- Colunas de public.afiliados usadas pelo app
-- (lib/saas/afiliados-server.ts + app/api/afiliados/**):
--   id, user_id, codigo, email, pix_tipo, pix_chave, created_at, updated_at, vip_resgates
-- NÃO são colunas da tabela (derivados / auth metadata / sites):
--   nome, whatsapp → user_metadata; saldo/vendas/nível VIP → sites.conteudo_json;
--   saques → public.afiliado_saques; cidade → sites.cidade
-- ============================================================================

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

-- Harden partial / older tables (no-op when columns already exist).
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS codigo text;
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS email text NOT NULL DEFAULT '';
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS pix_tipo text NOT NULL DEFAULT '';
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS pix_chave text NOT NULL DEFAULT '';
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS vip_resgates jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Backfill defaults for rows that predate NOT NULL defaults (safe on fresh installs).
UPDATE public.afiliados SET email = '' WHERE email IS NULL;
UPDATE public.afiliados SET pix_tipo = '' WHERE pix_tipo IS NULL;
UPDATE public.afiliados SET pix_chave = '' WHERE pix_chave IS NULL;
UPDATE public.afiliados SET vip_resgates = '[]'::jsonb WHERE vip_resgates IS NULL;
UPDATE public.afiliados SET created_at = now() WHERE created_at IS NULL;
UPDATE public.afiliados SET updated_at = now() WHERE updated_at IS NULL;

CREATE INDEX IF NOT EXISTS afiliados_codigo_idx ON public.afiliados (codigo);
CREATE INDEX IF NOT EXISTS afiliados_user_id_idx ON public.afiliados (user_id);
-- Unique indexes for tables that predate UNIQUE constraints on CREATE.
CREATE UNIQUE INDEX IF NOT EXISTS afiliados_user_id_uidx ON public.afiliados (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS afiliados_codigo_uidx ON public.afiliados (codigo);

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

-- Optional: allow service role full access (admin client). Adjust RLS to taste.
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

COMMENT ON TABLE public.afiliados IS
  'Parceiros Vitrine: código de indicação + chave Pix para comissão dinâmica VIP.';
COMMENT ON COLUMN public.afiliados.vip_resgates IS
  'Histórico de resgates VIP [{ nivel, resgatado_em, status }].';
COMMENT ON TABLE public.afiliado_saques IS
  'Solicitações de saque Pix do saldo liberado (pagamento em até 24h).';
