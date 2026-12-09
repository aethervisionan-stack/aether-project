-- ============================================================================
-- Vitrine — Trava legal 7 dias (CDC Art. 49) em partner_commissions
-- available_at = created_at + 7 days; status inicial pendente_garantia.
-- Idempotente: ADD COLUMN IF NOT EXISTS + DROP/CREATE constraint.
-- ============================================================================

ALTER TABLE public.partner_commissions
  ADD COLUMN IF NOT EXISTS available_at timestamptz;

-- Backfill: rows already "liberado"/saqueados stay withdrawable now.
UPDATE public.partner_commissions
SET available_at = COALESCE(available_at, created_at)
WHERE available_at IS NULL;

ALTER TABLE public.partner_commissions
  ALTER COLUMN available_at SET DEFAULT (now() + interval '7 days');

-- Drop legacy status check (name may vary) then recreate with pendente_garantia.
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
      AND pg_get_constraintdef(c.oid) ILIKE '%status%'
  LOOP
    EXECUTE format(
      'ALTER TABLE public.partner_commissions DROP CONSTRAINT IF EXISTS %I',
      r.conname
    );
  END LOOP;
END $$;

ALTER TABLE public.partner_commissions
  DROP CONSTRAINT IF EXISTS partner_commissions_status_check;

ALTER TABLE public.partner_commissions
  ADD CONSTRAINT partner_commissions_status_check
  CHECK (
    status IN (
      'pendente_garantia',
      'liberado',
      'solicitado',
      'pago',
      'cancelado'
    )
  );

-- Default for new credits: hold until CDC reflection window ends.
ALTER TABLE public.partner_commissions
  ALTER COLUMN status SET DEFAULT 'pendente_garantia';

CREATE INDEX IF NOT EXISTS partner_commissions_ref_available_idx
  ON public.partner_commissions (ref_code, available_at, status);

COMMENT ON COLUMN public.partner_commissions.available_at IS
  'Momento em que o valor entra no saldo disponível (created_at + 7 dias — CDC Art. 49).';
COMMENT ON COLUMN public.partner_commissions.status IS
  'pendente_garantia (trava 7d) | liberado | solicitado | pago | cancelado';
