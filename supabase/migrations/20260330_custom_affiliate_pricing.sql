-- Customizable affiliate pricing on sites (previa / loja).
-- domain_type: free | paid
-- custom_monthly_price / first_month_price: reais (numeric)
-- Also mirrored inside conteudo_json for clients that only read JSON.

ALTER TABLE public.sites
  ADD COLUMN IF NOT EXISTS domain_type text,
  ADD COLUMN IF NOT EXISTS custom_monthly_price numeric,
  ADD COLUMN IF NOT EXISTS first_month_price numeric;

COMMENT ON COLUMN public.sites.domain_type IS
  'Affiliate pricing path: free (subdomínio) | paid (.com.br + R$50 setup)';
COMMENT ON COLUMN public.sites.custom_monthly_price IS
  'Mensalidade cobrada do lojista in BRL (≥ 70). Affiliate profit = price − 70.';
COMMENT ON COLUMN public.sites.first_month_price IS
  'First-month total in BRL (paid = monthly + 50, floor 120).';

CREATE INDEX IF NOT EXISTS sites_domain_type_idx
  ON public.sites (domain_type)
  WHERE domain_type IS NOT NULL;
