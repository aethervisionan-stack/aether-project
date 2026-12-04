-- ============================================================================
-- Vitrine — Sistema de Afiliados / Parceiros
-- Aplicar no Supabase SQL Editor (ou via CLI) se as tabelas ainda não existirem.
-- O app também grava afiliado_ref / comissão em sites.conteudo_json como fallback.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.afiliados (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  codigo text NOT NULL UNIQUE,
  email text NOT NULL DEFAULT '',
  pix_tipo text NOT NULL DEFAULT '',
  pix_chave text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT afiliados_codigo_len CHECK (char_length(codigo) >= 3),
  CONSTRAINT afiliados_pix_tipo_check CHECK (
    pix_tipo = '' OR pix_tipo IN ('cpf', 'email', 'telefone', 'aleatoria')
  )
);

CREATE INDEX IF NOT EXISTS afiliados_codigo_idx ON public.afiliados (codigo);
CREATE INDEX IF NOT EXISTS afiliados_user_id_idx ON public.afiliados (user_id);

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
  'Parceiros Vitrine: código de indicação + chave Pix para comissão R$ 150/venda.';
COMMENT ON TABLE public.afiliado_saques IS
  'Solicitações de saque Pix do saldo liberado (pagamento em até 24h).';
