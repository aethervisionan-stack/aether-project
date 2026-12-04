-- ============================================================================
-- Vitrine — VIP Black Premium: persistência de resgates de prêmio
-- Coluna opcional em public.afiliados (app faz fallback se ausente).
-- ============================================================================

ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS vip_resgates jsonb NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.afiliados.vip_resgates IS
  'Histórico de resgates VIP [{ nivel, resgatado_em, status }].';
