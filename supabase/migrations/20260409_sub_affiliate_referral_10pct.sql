-- ============================================================================
-- Vitrine — Sub-afiliados: 10% sobre ganho líquido (commission_type)
-- Aplicar no Supabase SQL Editor (ou via CLI). Idempotente.
--
-- Fluxo:
-- 1) Visitante chega com /parceiros?ref=CODIGO (ou ?convite=)
--    → cookie/localStorage convite_parceiro (30 dias)
-- 2) Signup do parceiro → afiliados.referred_by (+ indicado_por_* espelho)
-- 3) Stripe invoice.paid credita comissão líquida do afiliado em partner_commissions
--    (commission_type = affiliate_commission). Em seguida, se o afiliado tem
--    referred_by, o indicador recebe 10% desse líquido com
--    commission_type = sub_affiliate_bonus, status pendente_garantia e
--    available_at = now() + 7 days (CDC Art. 49).
-- Idempotência do bônus: invoice_id = '{source_invoice_id}__sub_affiliate_bonus'
-- ============================================================================

-- Canonical referral column (1 nível). Espelha indicado_por_codigo quando existir.
ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS referred_by text;

UPDATE public.afiliados
SET referred_by = NULLIF(BTRIM(indicado_por_codigo), '')
WHERE referred_by IS NULL
  AND indicado_por_codigo IS NOT NULL
  AND BTRIM(indicado_por_codigo) <> '';

CREATE INDEX IF NOT EXISTS afiliados_referred_by_idx
  ON public.afiliados (referred_by);

COMMENT ON COLUMN public.afiliados.referred_by IS
  'Código do parceiro indicador (1 nível). Link /parceiros?ref=CODIGO.';

-- partner_commissions: tipagem + base do bônus de 10%
ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS commission_type text NOT NULL DEFAULT 'affiliate_commission';

ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS net_affiliate_commission_cents integer;

ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS source_ref_code text;

UPDATE public.partner_commissions
SET commission_type = 'affiliate_commission'
WHERE commission_type IS NULL OR BTRIM(commission_type) = '';

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'partner_commissions'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%commission_type%'
  LOOP
    EXECUTE format(
      'ALTER TABLE public.partner_commissions DROP CONSTRAINT IF EXISTS %I',
      r.conname
    );
  END LOOP;
END $$;

ALTER TABLE public.partner_commissions
  DROP CONSTRAINT IF EXISTS partner_commissions_commission_type_check;

ALTER TABLE public.partner_commissions
  ADD CONSTRAINT partner_commissions_commission_type_check
  CHECK (
    commission_type IN ('affiliate_commission', 'sub_affiliate_bonus')
  );

CREATE INDEX IF NOT EXISTS partner_commissions_type_ref_idx
  ON public.partner_commissions (commission_type, ref_code, created_at DESC);

CREATE INDEX IF NOT EXISTS partner_commissions_source_ref_idx
  ON public.partner_commissions (source_ref_code);

COMMENT ON COLUMN public.partner_commissions.commission_type IS
  'affiliate_commission (ganho líquido do afiliado) | sub_affiliate_bonus (10% para o indicador).';
COMMENT ON COLUMN public.partner_commissions.net_affiliate_commission_cents IS
  'Base líquida (centavos) usada no cálculo do bônus de 10% (preenchido em sub_affiliate_bonus).';
COMMENT ON COLUMN public.partner_commissions.source_ref_code IS
  'Código do afiliado que gerou o ganho líquido (sub-afiliado).';
