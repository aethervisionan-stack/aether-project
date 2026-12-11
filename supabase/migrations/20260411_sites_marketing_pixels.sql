-- Meta Pixel + GA4 Measurement ID per store (optional marketing tracking)
-- Cole este arquivo no SQL Editor do Supabase Dashboard se o CLI estiver indisponível.
-- Ver também: docs/20260411_sites_marketing_pixels.md

ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS meta_pixel_id text NOT NULL DEFAULT '';

ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS ga4_measurement_id text NOT NULL DEFAULT '';

COMMENT ON COLUMN public.sites.meta_pixel_id IS
  'Meta (Facebook) Pixel ID opcional da loja — injetado em /loja/[slug]';
COMMENT ON COLUMN public.sites.ga4_measurement_id IS
  'Google Analytics 4 Measurement ID (G-…) opcional — injetado em /loja/[slug]';

-- Backfill from conteudo_json when columns are empty
UPDATE public.sites
SET
  meta_pixel_id = COALESCE(
    NULLIF(btrim(meta_pixel_id), ''),
    NULLIF(btrim(conteudo_json->>'metaPixelId'), ''),
    ''
  ),
  ga4_measurement_id = COALESCE(
    NULLIF(btrim(ga4_measurement_id), ''),
    NULLIF(btrim(conteudo_json->>'ga4MeasurementId'), ''),
    ''
  )
WHERE
  COALESCE(NULLIF(btrim(conteudo_json->>'metaPixelId'), ''), '') <> ''
  OR COALESCE(NULLIF(btrim(conteudo_json->>'ga4MeasurementId'), ''), '') <> ''
  OR COALESCE(NULLIF(btrim(meta_pixel_id), ''), '') <> ''
  OR COALESCE(NULLIF(btrim(ga4_measurement_id), ''), '') <> '';
