-- Radar Global compartilhado + chave Gemini do afiliado (BYOK).
-- Idempotente. O app lê e grava só com service role.
-- A coluna da chave fica criptografada no servidor e sem SELECT para anon/authenticated.

ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS gemini_api_key_enc text NOT NULL DEFAULT '';

COMMENT ON COLUMN public.afiliados.gemini_api_key_enc IS
  'Chave Gemini do afiliado cifrada no servidor (AES-GCM). Nunca devolver o valor cru.';

REVOKE ALL ON COLUMN public.afiliados.gemini_api_key_enc FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.lojas_globais (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  url text NOT NULL,
  plataforma text NOT NULL DEFAULT '',
  nicho text NOT NULL DEFAULT '',
  cidade text NOT NULL DEFAULT '',
  analise_ia text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'validada'
    CHECK (status IN ('validada', 'ocultada')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS lojas_globais_url_uidx
  ON public.lojas_globais (url);
CREATE INDEX IF NOT EXISTS lojas_globais_nicho_idx
  ON public.lojas_globais (nicho, created_at DESC);

CREATE TABLE IF NOT EXISTS public.historico_afiliados (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  loja_id uuid NOT NULL REFERENCES public.lojas_globais (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, loja_id)
);

CREATE INDEX IF NOT EXISTS historico_afiliados_user_idx
  ON public.historico_afiliados (user_id, created_at DESC);

ALTER TABLE public.lojas_globais ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historico_afiliados ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.lojas_globais IS
  'Cache global de lojas já analisadas pelo admin. O Radar do afiliado lê daqui sem chamar o Gemini.';
COMMENT ON TABLE public.historico_afiliados IS
  'Lojas do Radar Global que cada afiliado já recebeu no Scan Rápido.';
