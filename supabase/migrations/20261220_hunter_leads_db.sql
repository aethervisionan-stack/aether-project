-- Banco de Dados do Modo Hunter: acervo permanente de lojas concorrentes.
-- Idempotente. O app lê e grava só com service role.

CREATE TABLE IF NOT EXISTS public.hunter_leads_db (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  url text NOT NULL,
  nome text NOT NULL DEFAULT '',
  cidade text NOT NULL DEFAULT '',
  uf text NOT NULL DEFAULT '',
  nicho text NOT NULL DEFAULT '',
  concorrente text NOT NULL DEFAULT '',
  whatsapp text NOT NULL DEFAULT '',
  chance_migracao integer NOT NULL DEFAULT 55,
  economia_estimada integer NOT NULL DEFAULT 0,
  abordada boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS hunter_leads_db_url_uidx
  ON public.hunter_leads_db (url);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'hunter_leads_db_url_key'
  ) THEN
    ALTER TABLE public.hunter_leads_db
      ADD CONSTRAINT hunter_leads_db_url_key UNIQUE USING INDEX hunter_leads_db_url_uidx;
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS hunter_leads_db_cidade_uf_idx
  ON public.hunter_leads_db (cidade, uf);
CREATE INDEX IF NOT EXISTS hunter_leads_db_concorrente_idx
  ON public.hunter_leads_db (concorrente, created_at DESC);
CREATE INDEX IF NOT EXISTS hunter_leads_db_abordada_idx
  ON public.hunter_leads_db (abordada, created_at DESC);

ALTER TABLE public.hunter_leads_db ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.hunter_leads_db FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.hunter_leads_db TO service_role;

COMMENT ON TABLE public.hunter_leads_db IS
  'Acervo permanente do Modo Hunter. URL normalizada é a chave única.';
