-- Pedidos da loja para o Gerente IA ler o movimento ao vivo.
-- A API usa a service role. Sem policy, anon e authenticated não leem a tabela.

CREATE TABLE IF NOT EXISTS public.loja_pedidos (
  id text PRIMARY KEY,
  site_id text NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS loja_pedidos_site_updated_idx
  ON public.loja_pedidos (site_id, updated_at DESC);

ALTER TABLE public.loja_pedidos ENABLE ROW LEVEL SECURITY;
