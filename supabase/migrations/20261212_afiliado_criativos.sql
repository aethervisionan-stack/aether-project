-- Cota do estúdio de criativos do afiliado.
-- 3 gerações grátis (criativos_gratis_usados) e créditos pagos a R$ 2,00
-- (criativos_creditos_pagos). criativos_sessoes evita creditar o mesmo
-- checkout da Stripe duas vezes (webhook + retorno).

ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS criativos_gratis_usados integer NOT NULL DEFAULT 0;

ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS criativos_creditos_pagos integer NOT NULL DEFAULT 0;

ALTER TABLE public.afiliados
  ADD COLUMN IF NOT EXISTS criativos_sessoes jsonb NOT NULL DEFAULT '[]'::jsonb;

UPDATE public.afiliados
SET criativos_gratis_usados = 0
WHERE criativos_gratis_usados IS NULL;

UPDATE public.afiliados
SET criativos_creditos_pagos = 0
WHERE criativos_creditos_pagos IS NULL;

UPDATE public.afiliados
SET criativos_sessoes = '[]'::jsonb
WHERE criativos_sessoes IS NULL;
