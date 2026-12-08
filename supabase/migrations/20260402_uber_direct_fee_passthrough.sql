-- Uber Direct fee pass-through modes (customer pays Uber freight rules)

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'uber_fee_mode' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE public.uber_fee_mode AS ENUM (
      'customer_pays_exact',
      'customer_pays_with_margin',
      'free_shipping_above'
    );
  END IF;
END $$;

ALTER TABLE public.sites
  ADD COLUMN IF NOT EXISTS uber_fee_mode public.uber_fee_mode NOT NULL DEFAULT 'customer_pays_exact',
  ADD COLUMN IF NOT EXISTS uber_fee_margin numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS uber_fee_margin_type text NOT NULL DEFAULT 'fixed',
  ADD COLUMN IF NOT EXISTS uber_free_shipping_min_order numeric;

COMMENT ON COLUMN public.sites.uber_fee_mode IS
  'customer_pays_exact | customer_pays_with_margin | free_shipping_above';
COMMENT ON COLUMN public.sites.uber_fee_margin IS
  'Extra margin on Uber fee: reais (fixed) or percent points when uber_fee_margin_type=percent. Default 0.';
COMMENT ON COLUMN public.sites.uber_fee_margin_type IS
  'fixed (BRL) or percent. Distinguishes fixed vs % for uber_fee_margin.';
COMMENT ON COLUMN public.sites.uber_free_shipping_min_order IS
  'When mode=free_shipping_above, customer frete=0 if products total >= this BRL amount.';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'sites_uber_fee_margin_type_check'
  ) THEN
    ALTER TABLE public.sites
      ADD CONSTRAINT sites_uber_fee_margin_type_check
      CHECK (uber_fee_margin_type IN ('fixed', 'percent'));
  END IF;
END $$;
