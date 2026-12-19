-- Motoboys parceiros vinculados à loja. A API usa a service role.
-- Se a tabela ainda não existir no projeto, o painel grava o mesmo cadastro no JSONB da loja.

CREATE TABLE IF NOT EXISTS public.entregadores_parceiros (
  id text PRIMARY KEY,
  site_id text NOT NULL,
  nome text NOT NULL,
  whatsapp text NOT NULL,
  pin text NOT NULL,
  pix text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pendente',
  online boolean NOT NULL DEFAULT false,
  session_token text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS entregadores_parceiros_site_idx
  ON public.entregadores_parceiros (site_id, status);

ALTER TABLE public.entregadores_parceiros ENABLE ROW LEVEL SECURITY;
