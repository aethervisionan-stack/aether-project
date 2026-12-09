-- ============================================================================
-- MyStore / mynewstore.com.br — public.sites.slug for *.mynewstore.com.br
-- Idempotent. Safe to re-run in Supabase SQL Editor if CLI migrate is unavailable.
-- ============================================================================

ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS slug text;

COMMENT ON COLUMN public.sites.slug IS
  'Storefront subdomain label for https://{slug}.mynewstore.com.br (unique).';

-- Backfill from existing FQDN (first label) or company name when slug is empty.
UPDATE public.sites
SET slug = lower(
  trim(
    both '-' FROM
    regexp_replace(
      regexp_replace(
        regexp_replace(
          translate(
            lower(
              coalesce(
                nullif(trim(split_part(dominio, '.', 1)), ''),
                nullif(trim(nome_empresa), ''),
                replace(id::text, '-', '')
              )
            ),
            'áàâãäéèêëíìîïóòôõöúùûüçñ',
            'aaaaaeeeeiiiiooooouuuucn'
          ),
          '[^a-z0-9-]+',
          '',
          'g'
        ),
        '-+',
        '-',
        'g'
      ),
      '(^-|-$)',
      '',
      'g'
    )
  )
)
WHERE slug IS NULL OR btrim(slug) = '';

-- Resolve collisions by appending a short unique suffix (keeps UNIQUE viable).
WITH dups AS (
  SELECT
    id,
    slug,
    row_number() OVER (PARTITION BY slug ORDER BY created_at NULLS LAST, id) AS rn
  FROM public.sites
  WHERE slug IS NOT NULL AND btrim(slug) <> ''
)
UPDATE public.sites s
SET slug = left(d.slug, 40) || '-' || substr(replace(s.id::text, '-', ''), 1, 6)
FROM dups d
WHERE s.id = d.id
  AND d.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS sites_slug_unique_idx
  ON public.sites (slug)
  WHERE slug IS NOT NULL AND btrim(slug) <> '';

CREATE INDEX IF NOT EXISTS sites_slug_idx
  ON public.sites (slug);
