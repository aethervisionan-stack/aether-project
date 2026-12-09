-- Delivery Module launch: independent methods + merchant Lalamove BYOA
-- Extends 20260401–04 flexible delivery. Uber Direct stays Em breve (scopes pending).

ALTER TABLE public.sites
  ADD COLUMN IF NOT EXISTS own_delivery_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS pickup_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS own_delivery_free_threshold integer NOT NULL DEFAULT 6000,
  ADD COLUMN IF NOT EXISTS own_delivery_eta_min integer NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS own_delivery_eta_max integer NOT NULL DEFAULT 45,
  ADD COLUMN IF NOT EXISTS lalamove_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS lalamove_api_key text,
  ADD COLUMN IF NOT EXISTS lalamove_api_secret text,
  ADD COLUMN IF NOT EXISTS lalamove_market text NOT NULL DEFAULT 'BR_SAO';

COMMENT ON COLUMN public.sites.own_delivery_enabled IS
  'When true, checkout offers Entrega Própria / Motoboy Local with fixed fee.';
COMMENT ON COLUMN public.sites.pickup_enabled IS
  'When true, checkout offers Retirada no Balcão / Loja (free).';
COMMENT ON COLUMN public.sites.own_delivery_free_threshold IS
  'Free own-delivery when products total >= this amount in cents (e.g. 6000 = R$60). 0 = never free by threshold.';
COMMENT ON COLUMN public.sites.own_delivery_eta_min IS
  'Lower bound ETA minutes shown at checkout for own delivery.';
COMMENT ON COLUMN public.sites.own_delivery_eta_max IS
  'Upper bound ETA minutes shown at checkout for own delivery.';
COMMENT ON COLUMN public.sites.lalamove_enabled IS
  'When true and credentials set, checkout offers Lalamove freight via merchant BYOA.';
COMMENT ON COLUMN public.sites.lalamove_api_key IS
  'Lalamove Partner API Key (pk_test_* / pk_prod_*). Safe to expose masked in UI.';
COMMENT ON COLUMN public.sites.lalamove_api_secret IS
  'Lalamove API Secret — store AES-GCM ciphertext from app (enc:v1:…); never log plaintext.';
COMMENT ON COLUMN public.sites.lalamove_market IS
  'Merchant city/market preference (BR_SAO, BR_RIO, BR_BHZ, BR_CUR, BR_POA, BR_BSB). API Market header uses BR.';

-- Backfill from legacy delivery_mode / own ETA
UPDATE public.sites
SET
  own_delivery_enabled = CASE
    WHEN delivery_mode IN ('own_delivery', 'both') THEN true
    WHEN delivery_mode = 'uber_auto' THEN false
    ELSE own_delivery_enabled
  END,
  own_delivery_eta_min = GREATEST(
    5,
    LEAST(
      coalesce(own_delivery_estimated_minutes, 40) - 10,
      coalesce(own_delivery_estimated_minutes, 40)
    )
  ),
  own_delivery_eta_max = GREATEST(
    coalesce(own_delivery_estimated_minutes, 40),
    15
  )
WHERE true;

-- Mirror into conteudo_json for storefront fallbacks
UPDATE public.sites
SET conteudo_json = coalesce(conteudo_json, '{}'::jsonb) || jsonb_build_object(
  'own_delivery_enabled', own_delivery_enabled,
  'pickup_enabled', pickup_enabled,
  'own_delivery_free_threshold', own_delivery_free_threshold,
  'own_delivery_eta_min', own_delivery_eta_min,
  'own_delivery_eta_max', own_delivery_eta_max,
  'lalamove_enabled', lalamove_enabled,
  'lalamove_market', lalamove_market,
  'lalamove_configured', (
    nullif(trim(coalesce(lalamove_api_key, '')), '') IS NOT NULL
    AND nullif(trim(coalesce(lalamove_api_secret, '')), '') IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS sites_lalamove_enabled_idx
  ON public.sites (lalamove_enabled)
  WHERE lalamove_enabled = true;
