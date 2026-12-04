-- ============================================================================
-- Vitrine — Perfil executivo do afiliado (Meu Perfil)
-- Aplicar no Supabase SQL Editor (ou via CLI) se as colunas ainda não existirem.
-- Idempotente: ADD COLUMN IF NOT EXISTS + backfill de defaults.
--
-- Colunas novas em public.afiliados:
--   nome, sobrenome, avatar_url, bio_curta, cidade_estado, whatsapp
-- Usadas por /api/afiliados/me (GET/PATCH), chat enriquecido e tab Meu Perfil.
-- ============================================================================

ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS nome text NOT NULL DEFAULT '';

ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS sobrenome text NOT NULL DEFAULT '';

ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS avatar_url text NOT NULL DEFAULT '';

ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS bio_curta text NOT NULL DEFAULT '';

ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS cidade_estado text NOT NULL DEFAULT '';

ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS whatsapp text NOT NULL DEFAULT '';

-- Backfill defaults for rows that predate NOT NULL defaults (safe on fresh installs).
UPDATE public.afiliados SET nome = '' WHERE nome IS NULL;
UPDATE public.afiliados SET sobrenome = '' WHERE sobrenome IS NULL;
UPDATE public.afiliados SET avatar_url = '' WHERE avatar_url IS NULL;
UPDATE public.afiliados SET bio_curta = '' WHERE bio_curta IS NULL;
UPDATE public.afiliados SET cidade_estado = '' WHERE cidade_estado IS NULL;
UPDATE public.afiliados SET whatsapp = '' WHERE whatsapp IS NULL;

COMMENT ON COLUMN public.afiliados.nome IS
  'Nome do parceiro (perfil executivo / chat).';
COMMENT ON COLUMN public.afiliados.sobrenome IS
  'Sobrenome do parceiro (perfil executivo / chat).';
COMMENT ON COLUMN public.afiliados.avatar_url IS
  'URL pública (site-images) ou data URL otimizada da foto de perfil.';
COMMENT ON COLUMN public.afiliados.bio_curta IS
  'Bio curta opcional do parceiro (até ~280 chars no app).';
COMMENT ON COLUMN public.afiliados.cidade_estado IS
  'Cidade/UF do parceiro (ex.: São Paulo - SP).';
COMMENT ON COLUMN public.afiliados.whatsapp IS
  'WhatsApp de contato do parceiro (texto livre / E.164).';
