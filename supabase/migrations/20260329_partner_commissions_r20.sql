-- ============================================================================
-- Vitrine — Comissões recorrentes eternas R$ 20,00/mês (partner_commissions)
-- Aplicar no Supabase SQL Editor (ou via CLI).
-- Idempotente: CREATE IF NOT EXISTS + ADD COLUMN IF NOT EXISTS.
--
-- Modelo: mensalidade R$ 70,00 = R$ 50 plataforma + R$ 20 afiliado (por loja ativa).
-- Idempotência: UNIQUE(invoice_id) — retries do Stripe webhook não duplicam crédito.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.partner_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id text NOT NULL,
  ref_code text NOT NULL,
  site_id text NOT NULL DEFAULT '',
  stripe_subscription_id text NOT NULL DEFAULT '',
  valor_centavos integer NOT NULL DEFAULT 2000
    CHECK (valor_centavos > 0),
  status text NOT NULL DEFAULT 'liberado'
    CHECK (status IN ('liberado', 'solicitado', 'pago', 'cancelado')),
  saque_id uuid REFERENCES public.afiliado_saques (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT partner_commissions_invoice_uidx UNIQUE (invoice_id)
);

ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS invoice_id text;
ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS ref_code text;
ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS site_id text NOT NULL DEFAULT '';
ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS stripe_subscription_id text NOT NULL DEFAULT '';
ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS valor_centavos integer NOT NULL DEFAULT 2000;
ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'liberado';
ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS saque_id uuid;
ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS partner_commissions_invoice_uidx
  ON public.partner_commissions (invoice_id);

CREATE INDEX IF NOT EXISTS partner_commissions_ref_status_idx
  ON public.partner_commissions (ref_code, status, created_at DESC);

CREATE INDEX IF NOT EXISTS partner_commissions_site_idx
  ON public.partner_commissions (site_id);

ALTER TABLE public.partner_commissions ENABLE ROW LEVEL SECURITY;

-- Service role (admin client) bypasses RLS; no public policies required for inserts.
DROP POLICY IF EXISTS partner_commissions_select_own ON public.partner_commissions;
CREATE POLICY partner_commissions_select_own ON public.partner_commissions
  FOR SELECT USING (
    EXISTS (
      SELECT 1
      FROM public.afiliados a
      WHERE a.codigo = partner_commissions.ref_code
        AND a.user_id = auth.uid()
    )
  );

COMMENT ON TABLE public.partner_commissions IS
  'Comissão recorrente fixa R$ 20,00/mês por loja ativa indicada (invoice.paid). Idempotente via invoice_id.';
COMMENT ON COLUMN public.partner_commissions.invoice_id IS
  'Stripe Invoice.id — chave de idempotência contra retries do webhook.';
COMMENT ON COLUMN public.partner_commissions.ref_code IS
  'Código do afiliado (afiliado_ref / metadata.ref_code).';
COMMENT ON COLUMN public.partner_commissions.valor_centavos IS
  'Sempre 2000 (R$ 20,00) no modelo atual — comissão fixa, não percentual.';
