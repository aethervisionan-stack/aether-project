-- ============================================================================
-- Vitrine — Comunidade & Networking ao Vivo (chat de afiliados)
-- Aplicar no Supabase SQL Editor (ou via CLI) se a tabela ainda não existir.
-- Idempotente: CREATE IF NOT EXISTS + DROP/CREATE POLICY.
--
-- Colunas usadas por app/api/afiliados/chat:
--   id, user_id, afiliado_codigo, autor_nome, nivel_vip, mensagem,
--   destaque_venda, created_at
-- RLS: authenticated pode SELECT e INSERT (comunidade entre parceiros).
-- ============================================================================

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

ALTER TABLE public.afiliados_chat_mensagens
  ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.afiliados_chat_mensagens
  ADD COLUMN IF NOT EXISTS afiliado_codigo text;
ALTER TABLE public.afiliados_chat_mensagens
  ADD COLUMN IF NOT EXISTS autor_nome text;
ALTER TABLE public.afiliados_chat_mensagens
  ADD COLUMN IF NOT EXISTS nivel_vip integer NOT NULL DEFAULT 1;
ALTER TABLE public.afiliados_chat_mensagens
  ADD COLUMN IF NOT EXISTS mensagem text;
ALTER TABLE public.afiliados_chat_mensagens
  ADD COLUMN IF NOT EXISTS destaque_venda boolean NOT NULL DEFAULT false;
ALTER TABLE public.afiliados_chat_mensagens
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now());

-- Ensure FK when table pre-existed without it (safe no-op if already present).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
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
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS afiliados_chat_insert_authenticated ON public.afiliados_chat_mensagens;
CREATE POLICY afiliados_chat_insert_authenticated ON public.afiliados_chat_mensagens
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

COMMENT ON TABLE public.afiliados_chat_mensagens IS
  'Chat ao vivo da comunidade Vitrine Partners (dicas, scripts, ativações).';
COMMENT ON COLUMN public.afiliados_chat_mensagens.nivel_vip IS
  'Nível VIP 1–7 do autor no momento do envio.';
COMMENT ON COLUMN public.afiliados_chat_mensagens.destaque_venda IS
  'true = mensagem de venda fechada (destaque visual ouro/verde).';
