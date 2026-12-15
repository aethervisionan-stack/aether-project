-- Atendente IA oficial no WhatsApp (Meta Cloud API).
-- A loja vive em public.sites. O token fica só no servidor (RLS sem policy).
-- site_id começa como uuid, como pedido, e acompanha o tipo real de public.sites.id.

CREATE TABLE IF NOT EXISTS public.loja_whatsapp_conexoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid UNIQUE,
  phone_number_id text UNIQUE,
  waba_id text,
  display_phone_number text,
  access_token text,
  ativo boolean NOT NULL DEFAULT true,
  tom_atendimento text NOT NULL DEFAULT 'amigavel',
  pausado_ate_por_contato jsonb NOT NULL DEFAULT '{}'::jsonb,
  ultimas_respostas jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.loja_whatsapp_conexoes
  ADD COLUMN IF NOT EXISTS phone_number_id text;
ALTER TABLE public.loja_whatsapp_conexoes
  ADD COLUMN IF NOT EXISTS waba_id text;
ALTER TABLE public.loja_whatsapp_conexoes
  ADD COLUMN IF NOT EXISTS display_phone_number text;
ALTER TABLE public.loja_whatsapp_conexoes
  ADD COLUMN IF NOT EXISTS access_token text;
ALTER TABLE public.loja_whatsapp_conexoes
  ADD COLUMN IF NOT EXISTS ativo boolean NOT NULL DEFAULT true;
ALTER TABLE public.loja_whatsapp_conexoes
  ADD COLUMN IF NOT EXISTS tom_atendimento text NOT NULL DEFAULT 'amigavel';
ALTER TABLE public.loja_whatsapp_conexoes
  ADD COLUMN IF NOT EXISTS pausado_ate_por_contato jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.loja_whatsapp_conexoes
  ADD COLUMN IF NOT EXISTS ultimas_respostas jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.loja_whatsapp_conexoes
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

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
    AND c.table_name = 'loja_whatsapp_conexoes'
    AND c.column_name = 'site_id';

  IF sites_udt = 'text' AND col_udt = 'uuid' THEN
    ALTER TABLE public.loja_whatsapp_conexoes
      ALTER COLUMN site_id TYPE text USING site_id::text;
  ELSIF sites_udt = 'uuid' AND col_udt = 'text' THEN
    ALTER TABLE public.loja_whatsapp_conexoes
      ALTER COLUMN site_id TYPE uuid USING NULLIF(site_id, '')::uuid;
  END IF;

  ALTER TABLE public.loja_whatsapp_conexoes
    ALTER COLUMN site_id SET NOT NULL;

  IF sites_udt IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM pg_constraint
       WHERE conname = 'loja_whatsapp_conexoes_site_id_fkey'
     ) THEN
    ALTER TABLE public.loja_whatsapp_conexoes
      ADD CONSTRAINT loja_whatsapp_conexoes_site_id_fkey
      FOREIGN KEY (site_id) REFERENCES public.sites (id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS loja_whatsapp_conexoes_site_id_idx
  ON public.loja_whatsapp_conexoes (site_id);

CREATE UNIQUE INDEX IF NOT EXISTS loja_whatsapp_conexoes_phone_idx
  ON public.loja_whatsapp_conexoes (phone_number_id)
  WHERE phone_number_id IS NOT NULL AND btrim(phone_number_id) <> '';

ALTER TABLE public.loja_whatsapp_conexoes ENABLE ROW LEVEL SECURITY;
