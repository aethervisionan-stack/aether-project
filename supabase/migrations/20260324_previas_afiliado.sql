-- Prévia Rápida de afiliados (Vitrine Partners)
-- Usa a tabela public.sites existente com:
--   status_pagamento = 'preview'
--   conteudo_json.is_previa / previa_slug / afiliado_id / nicho / afiliado_ref
-- Não cria tabela separada; índice opcional acelera /previa/[slug].

CREATE INDEX IF NOT EXISTS sites_previa_slug_idx
  ON public.sites ((conteudo_json->>'previa_slug'))
  WHERE lower(coalesce(status_pagamento, '')) IN ('preview', 'previa');

COMMENT ON INDEX public.sites_previa_slug_idx IS
  'Lookup rápido de prévias afiliado por conteudo_json.previa_slug';
