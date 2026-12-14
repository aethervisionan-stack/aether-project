-- Status público do pedido para a tela do cliente (sem nome, endereço ou telefone).
-- A API continua lendo loja_pedidos com a service role. O navegador só escuta esta tabela.

CREATE TABLE IF NOT EXISTS public.loja_pedido_status (
  id text PRIMARY KEY,
  site_id text NOT NULL,
  etapa text NOT NULL DEFAULT 'recebido',
  fulfillment text NOT NULL DEFAULT 'delivery',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.loja_pedido_status ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS loja_pedido_status_select ON public.loja_pedido_status;
CREATE POLICY loja_pedido_status_select
  ON public.loja_pedido_status
  FOR SELECT
  TO anon, authenticated
  USING (true);

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.loja_pedido_status;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;
