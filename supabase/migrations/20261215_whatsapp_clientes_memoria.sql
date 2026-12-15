-- Memória permanente de cada cliente do WhatsApp, por loja.
-- site_id começa como uuid e acompanha o tipo real de public.sites.id.

CREATE TABLE IF NOT EXISTS public.loja_whatsapp_clientes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid,
  telefone text,
  nome text,
  detalhes jsonb NOT NULL DEFAULT '[]'::jsonb,
  historico_mensagens jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.loja_whatsapp_clientes
  ADD COLUMN IF NOT EXISTS site_id uuid;
ALTER TABLE public.loja_whatsapp_clientes
  ADD COLUMN IF NOT EXISTS telefone text;
ALTER TABLE public.loja_whatsapp_clientes
  ADD COLUMN IF NOT EXISTS nome text;
ALTER TABLE public.loja_whatsapp_clientes
  ADD COLUMN IF NOT EXISTS detalhes jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.loja_whatsapp_clientes
  ADD COLUMN IF NOT EXISTS historico_mensagens jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.loja_whatsapp_clientes
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
DECLARE
  sites_udt text;
  col_udt text;
BEGIN
  SELECT c.udt_name INTO sites_udt
  FROM information_schema.columns c
  WHERE c.table_schema = 'public'
    AND c.table_name = 'sites'
    AND c.column_name = 'id';

  SELECT c.udt_name INTO col_udt
  FROM information_schema.columns c
  WHERE c.table_schema = 'public'
    AND c.table_name = 'loja_whatsapp_clientes'
    AND c.column_name = 'site_id';

  IF sites_udt = 'text' AND col_udt = 'uuid' THEN
    ALTER TABLE public.loja_whatsapp_clientes
      ALTER COLUMN site_id TYPE text USING site_id::text;
  ELSIF sites_udt = 'uuid' AND col_udt = 'text' THEN
    ALTER TABLE public.loja_whatsapp_clientes
      ALTER COLUMN site_id TYPE uuid USING NULLIF(site_id, '')::uuid;
  END IF;

  ALTER TABLE public.loja_whatsapp_clientes
    ALTER COLUMN site_id SET NOT NULL;
  ALTER TABLE public.loja_whatsapp_clientes
    ALTER COLUMN telefone SET NOT NULL;

  IF sites_udt IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM pg_constraint
       WHERE conname = 'loja_whatsapp_clientes_site_id_fkey'
     ) THEN
    ALTER TABLE public.loja_whatsapp_clientes
      ADD CONSTRAINT loja_whatsapp_clientes_site_id_fkey
      FOREIGN KEY (site_id) REFERENCES public.sites (id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'loja_whatsapp_clientes_site_telefone_key'
  ) THEN
    ALTER TABLE public.loja_whatsapp_clientes
      ADD CONSTRAINT loja_whatsapp_clientes_site_telefone_key
      UNIQUE (site_id, telefone);
  END IF;
END $$;

ALTER TABLE public.loja_whatsapp_clientes ENABLE ROW LEVEL SECURITY;
