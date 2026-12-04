-- ============================================================================
-- Vitrine — VIP Black Premium: persistência de resgates de prêmio
-- Coluna em public.afiliados (também incluída em 20260322_afiliados.sql).
-- App faz fallback se ausente. Idempotente.
-- ============================================================================

ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS vip_resgates jsonb NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.afiliados.vip_resgates IS
  'Histórico de resgates VIP [{ nivel, resgatado_em, status }].';
