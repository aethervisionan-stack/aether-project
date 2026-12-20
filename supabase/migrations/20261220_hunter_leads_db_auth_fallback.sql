-- Fallback de produção: usuário autenticado lê e grava o Banco Hunter
-- quando a service role não estiver disponível na Vercel.

GRANT SELECT, INSERT, UPDATE ON TABLE public.hunter_leads_db TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'hunter_leads_db'
      AND policyname = 'hunter_leads_db_authenticated_all'
  ) THEN
    CREATE POLICY hunter_leads_db_authenticated_all
      ON public.hunter_leads_db
      FOR ALL
      TO authenticated
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;
