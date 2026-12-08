-- Entrega Inteligente Flexível
-- delivery_mode: uber_auto | own_delivery | both
-- Own delivery fee rules + ETA. Uber uses central env credentials.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'store_delivery_mode' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE public.store_delivery_mode AS ENUM (
      'uber_auto',
      'own_delivery',
      'both'
    );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'own_delivery_fee_type' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE public.own_delivery_fee_type AS ENUM (
      'fixed',
      'by_neighborhood',
      'free'
    );
  END IF;
END $$;

ALTER TABLE public.sites
  ADD COLUMN IF NOT EXISTS delivery_mode public.store_delivery_mode,
  ADD COLUMN IF NOT EXISTS own_delivery_fee_type public.own_delivery_fee_type
    NOT NULL DEFAULT 'fixed',
  ADD COLUMN IF NOT EXISTS own_delivery_fixed_fee integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS own_delivery_estimated_minutes integer NOT NULL DEFAULT 40;

COMMENT ON COLUMN public.sites.delivery_mode IS
  'uber_auto = Uber Direct after pay; own_delivery = merchant riders; both = customer chooses at checkout.';
COMMENT ON COLUMN public.sites.own_delivery_fee_type IS
  'How own-delivery freight is priced: fixed cents, by neighborhood, or free.';
COMMENT ON COLUMN public.sites.own_delivery_fixed_fee IS
  'Own delivery fixed fee in cents (BRL). Used when fee_type = fixed (and as fallback).';
COMMENT ON COLUMN public.sites.own_delivery_estimated_minutes IS
  'Shown ETA minutes for own delivery at checkout (e.g. 40).';

-- Backfill from existing Uber Direct flags
UPDATE public.sites
SET delivery_mode = 'uber_auto'
WHERE delivery_mode IS NULL
  AND coalesce(uber_direct_enabled, false) = true;

-- Preview / demo stores: hybrid with Uber demo + sensible own fee
UPDATE public.sites
SET
  delivery_mode = 'both',
  uber_direct_enabled = true,
  uber_direct_mode = 'demo',
  own_delivery_fee_type = 'fixed',
  own_delivery_fixed_fee = 899,
  own_delivery_estimated_minutes = 40,
  conteudo_json = coalesce(conteudo_json, '{}'::jsonb) || jsonb_build_object(
    'delivery_mode', 'both',
    'uber_direct_enabled', true,
    'uber_direct_mode', 'demo',
    'own_delivery_fee_type', 'fixed',
    'own_delivery_fixed_fee', 899,
    'own_delivery_estimated_minutes', 40
  )
WHERE
  coalesce((conteudo_json->>'is_previa')::boolean, false) = true
  OR nullif(trim(conteudo_json->>'previa_slug'), '') IS NOT NULL;

CREATE INDEX IF NOT EXISTS sites_delivery_mode_idx
  ON public.sites (delivery_mode)
  WHERE delivery_mode IS NOT NULL;
