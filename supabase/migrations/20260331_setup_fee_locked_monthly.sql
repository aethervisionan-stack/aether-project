-- Lock mensalidade at R$70; affiliate only customizes setup / implantação.
-- setup_fee: reais (free ≥ 0, paid ≥ 50)
-- affiliate_setup_profit mirrored in conteudo_json
-- custom_monthly_price kept for compat (always 70 going forward)

ALTER TABLE public.sites
  ADD COLUMN IF NOT EXISTS setup_fee numeric;

COMMENT ON COLUMN public.sites.setup_fee IS
  'One-time implantação fee in BRL. Free floor 0 (affiliate keeps 100%); paid floor 50 (affiliate keeps setup − 50).';
COMMENT ON COLUMN public.sites.custom_monthly_price IS
  'Locked mensalidade in BRL (always 70 = R$50 platform + R$20 affiliate).';
COMMENT ON COLUMN public.sites.first_month_price IS
  'First payment in BRL = 70 + setup_fee (paid floor 120).';
COMMENT ON COLUMN public.sites.domain_type IS
  'Affiliate path: free (subdomínio) | paid (.com.br, setup floor R$50)';

CREATE INDEX IF NOT EXISTS sites_setup_fee_idx
  ON public.sites (setup_fee)
  WHERE setup_fee IS NOT NULL;
