-- Uber Direct multi-tenant BYOA (Bring Your Own Account)
-- Credentials are per-store (sites). Client secret must be encrypted at app layer before write.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'uber_direct_mode' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE public.uber_direct_mode AS ENUM ('demo', 'production');
  END IF;
END $$;

ALTER TABLE public.sites
  ADD COLUMN IF NOT EXISTS uber_direct_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS uber_direct_mode public.uber_direct_mode NOT NULL DEFAULT 'demo',
  ADD COLUMN IF NOT EXISTS uber_customer_id text,
  ADD COLUMN IF NOT EXISTS uber_client_id text,
  ADD COLUMN IF NOT EXISTS uber_client_secret text,
  ADD COLUMN IF NOT EXISTS uber_pickup_address text,
  ADD COLUMN IF NOT EXISTS uber_pickup_phone text,
  ADD COLUMN IF NOT EXISTS uber_pickup_name text;

COMMENT ON COLUMN public.sites.uber_direct_enabled IS
  'When true, checkout may offer Uber Direct freight (demo or production keys).';
COMMENT ON COLUMN public.sites.uber_direct_mode IS
  'demo = simulated quote/tracking; production = real Deliveries API with merchant keys.';
COMMENT ON COLUMN public.sites.uber_customer_id IS
  'Uber Direct Customer ID (UUID) from direct.uber.com Developer tab.';
COMMENT ON COLUMN public.sites.uber_client_id IS
  'Uber Direct OAuth Client ID.';
COMMENT ON COLUMN public.sites.uber_client_secret IS
  'Uber Direct OAuth Client Secret — store AES-GCM ciphertext from app, never plaintext in logs.';
COMMENT ON COLUMN public.sites.uber_pickup_address IS
  'Pickup address string or JSON address blob for Uber Direct.';
COMMENT ON COLUMN public.sites.uber_pickup_phone IS
  'Pickup phone in international format (+55…).';
COMMENT ON COLUMN public.sites.uber_pickup_name IS
  'Pickup contact / store display name for Uber Direct.';

CREATE INDEX IF NOT EXISTS sites_uber_direct_enabled_idx
  ON public.sites (uber_direct_enabled)
  WHERE uber_direct_enabled = true;

-- Demo / preview stores: enable demo mode when flagged in conteudo_json
UPDATE public.sites
SET
  uber_direct_enabled = true,
  uber_direct_mode = 'demo'
WHERE
  coalesce((conteudo_json->>'is_previa')::boolean, false) = true
  OR nullif(trim(conteudo_json->>'previa_slug'), '') IS NOT NULL;
