-- Partner security: Pix holder identity + one open withdrawal per affiliate.
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS pix_titular text NOT NULL DEFAULT '';
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS pix_documento text NOT NULL DEFAULT '';
ALTER TABLE public.afiliados ADD COLUMN IF NOT EXISTS saque_lock_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS afiliado_saques_one_open_uidx
  ON public.afiliado_saques (afiliado_id)
  WHERE status IN ('solicitado', 'pendente', 'processando');
