-- ============================================================================
-- Vitrine — Indicação de Novos Parceiros (1 nível, 10% = R$ 15,00)
-- Aplicar no Supabase SQL Editor (ou via CLI) se as colunas ainda não existirem.
-- Idempotente: ADD COLUMN IF NOT EXISTS + índices seguros.
--
-- Fluxo:
--   1) Visitante chega com /afiliados?convite=CODIGO ou /?convite=CODIGO
--      → cookie/localStorage convite_parceiro (30 dias)
--   2) No signup do parceiro → afiliados.indicado_por_codigo + indicado_por_user_id
--      (bloqueia auto-indicação)
--   3) Quando o indicado ativa uma venda (Stripe) → indicador recebe +1500 centavos
--      em ganhos_rede (+ saldo derivado) e linha em extrato_rede
-- ============================================================================

ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS indicado_por_codigo text;

ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS indicado_por_user_id uuid;

ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS ganhos_rede integer NOT NULL DEFAULT 0;

ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS extrato_rede jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Backfill defaults for rows that predate NOT NULL defaults.
UPDATE public.afiliados SET ganhos_rede = 0 WHERE ganhos_rede IS NULL;
UPDATE public.afiliados SET extrato_rede = '[]'::jsonb WHERE extrato_rede IS NULL;

CREATE INDEX IF NOT EXISTS afiliados_indicado_por_codigo_idx
  ON public.afiliados (indicado_por_codigo);

CREATE INDEX IF NOT EXISTS afiliados_indicado_por_user_id_idx
  ON public.afiliados (indicado_por_user_id);

COMMENT ON COLUMN public.afiliados.indicado_por_codigo IS
  'Código do parceiro que convidou este afiliado (1 nível). Cookie convite_parceiro.';
COMMENT ON COLUMN public.afiliados.indicado_por_user_id IS
  'user_id do parceiro indicador (espelho de indicado_por_codigo).';
COMMENT ON COLUMN public.afiliados.ganhos_rede IS
  'Saldo disponível de bônus de indicação (centavos). +1500 por venda ativada do indicado.';
COMMENT ON COLUMN public.afiliados.extrato_rede IS
  'Ledger JSON [{tipo, descricao, valor_centavos, site_id, indicado_codigo, created_at}].';
