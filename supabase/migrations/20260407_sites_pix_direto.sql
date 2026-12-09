-- Pix direto do lojista em public.sites (0% comissão plataforma)
-- Colunas espelhadas também em conteudo_json.chavePix / pixTipo / pixTitularNome / pixCidade.
-- Cole no SQL Editor do Supabase Dashboard se o CLI não estiver disponível
-- (ver docs/20260407_sites_pix_direto.md).

ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS pix_tipo text NOT NULL DEFAULT '';

ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS pix_chave text NOT NULL DEFAULT '';

ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS pix_titular_nome text NOT NULL DEFAULT '';

ALTER TABLE IF EXISTS public.sites
  ADD COLUMN IF NOT EXISTS pix_cidade text NOT NULL DEFAULT '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'sites_pix_tipo_check'
      AND conrelid = 'public.sites'::regclass
  ) THEN
    ALTER TABLE public.sites
      ADD CONSTRAINT sites_pix_tipo_check CHECK (
        pix_tipo = ''
        OR pix_tipo IN ('cpf', 'cnpj', 'email', 'telefone', 'aleatoria')
      );
  END IF;
END $$;

COMMENT ON COLUMN public.sites.pix_tipo IS
  'Tipo da chave Pix do lojista: cpf | cnpj | email | telefone | aleatoria';
COMMENT ON COLUMN public.sites.pix_chave IS
  'Chave Pix do lojista para QR BR Code / EMV no checkout (0% comissão)';
COMMENT ON COLUMN public.sites.pix_titular_nome IS
  'Nome do titular da conta Pix (EMV tag 59, máx. 25)';
COMMENT ON COLUMN public.sites.pix_cidade IS
  'Cidade do recebedor Pix (EMV tag 60, máx. 15)';

-- Backfill from conteudo_json when columns are empty
UPDATE public.sites
SET
  pix_chave = COALESCE(
    NULLIF(btrim(pix_chave), ''),
    NULLIF(btrim(conteudo_json->>'chavePix'), ''),
    ''
  ),
  pix_tipo = COALESCE(
    NULLIF(btrim(pix_tipo), ''),
    NULLIF(btrim(conteudo_json->>'pixTipo'), ''),
    ''
  ),
  pix_titular_nome = COALESCE(
    NULLIF(btrim(pix_titular_nome), ''),
    NULLIF(btrim(conteudo_json->>'pixTitularNome'), ''),
    NULLIF(btrim(nome_empresa), ''),
    ''
  ),
  pix_cidade = COALESCE(
    NULLIF(btrim(pix_cidade), ''),
    NULLIF(btrim(conteudo_json->>'pixCidade'), ''),
    NULLIF(btrim(split_part(cidade, ',', 1)), ''),
    ''
  )
WHERE
  COALESCE(NULLIF(btrim(conteudo_json->>'chavePix'), ''), '') <> ''
  OR COALESCE(NULLIF(btrim(pix_chave), ''), '') <> '';
