-- UF da loja + ponteiro da fila nacional.
-- Idempotente. Aplicar no SQL Editor do Supabase. O app não executa este arquivo.

ALTER TABLE public.lojas_globais
  ADD COLUMN IF NOT EXISTS estado text NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS lojas_globais_estado_nicho_idx
  ON public.lojas_globais (estado, nicho, created_at DESC);

COMMENT ON COLUMN public.lojas_globais.estado IS
  'UF brasileira (SP, RJ...) ou código do país quando a cidade é de fora (Madrid -> ES).';

UPDATE public.lojas_globais
SET estado = CASE
  WHEN cidade ILIKE 'Vitória da Conquista%' THEN 'BA'
  WHEN cidade ILIKE 'Feira de Santana%' THEN 'BA'
  WHEN cidade ILIKE 'São José do Rio Preto%' THEN 'SP'
  WHEN cidade ILIKE 'São José dos Campos%' THEN 'SP'
  WHEN cidade ILIKE 'São Bernardo do Campo%' THEN 'SP'
  WHEN cidade ILIKE 'Campos dos Goytacazes%' THEN 'RJ'
  WHEN cidade ILIKE 'Ribeirão Preto%' THEN 'SP'
  WHEN cidade ILIKE 'Belo Horizonte%' THEN 'MG'
  WHEN cidade ILIKE 'Rio de Janeiro%' THEN 'RJ'
  WHEN cidade ILIKE 'Porto Alegre%' THEN 'RS'
  WHEN cidade ILIKE 'São Paulo%' THEN 'SP'
  WHEN cidade ILIKE 'Campo Grande%' THEN 'MS'
  WHEN cidade ILIKE 'João Pessoa%' THEN 'PB'
  WHEN cidade ILIKE 'Porto Velho%' THEN 'RO'
  WHEN cidade ILIKE 'Rio Branco%' THEN 'AC'
  WHEN cidade ILIKE 'Juiz de Fora%' THEN 'MG'
  WHEN cidade ILIKE 'Montes Claros%' THEN 'MG'
  WHEN cidade ILIKE 'Ponta Grossa%' THEN 'PR'
  WHEN cidade ILIKE 'Caxias do Sul%' THEN 'RS'
  WHEN cidade ILIKE 'Florianópolis%' THEN 'SC'
  WHEN cidade ILIKE 'Cidade do México%' OR cidade ILIKE 'Cidade do Mexico%' THEN 'MX'
  WHEN cidade ILIKE 'Bauru%' THEN 'SP'
  WHEN cidade ILIKE 'Campinas%' THEN 'SP'
  WHEN cidade ILIKE 'Sorocaba%' THEN 'SP'
  WHEN cidade ILIKE 'Santos%' THEN 'SP'
  WHEN cidade ILIKE 'Piracicaba%' THEN 'SP'
  WHEN cidade ILIKE 'Jundiaí%' OR cidade ILIKE 'Jundiai%' THEN 'SP'
  WHEN cidade ILIKE 'Guarulhos%' THEN 'SP'
  WHEN cidade ILIKE 'Osasco%' THEN 'SP'
  WHEN cidade ILIKE 'Uberlândia%' OR cidade ILIKE 'Uberlandia%' THEN 'MG'
  WHEN cidade ILIKE 'Contagem%' THEN 'MG'
  WHEN cidade ILIKE 'Uberaba%' THEN 'MG'
  WHEN cidade ILIKE 'Londrina%' THEN 'PR'
  WHEN cidade ILIKE 'Maringá%' OR cidade ILIKE 'Maringa%' THEN 'PR'
  WHEN cidade ILIKE 'Cascavel%' THEN 'PR'
  WHEN cidade ILIKE 'Curitiba%' THEN 'PR'
  WHEN cidade ILIKE 'Joinville%' THEN 'SC'
  WHEN cidade ILIKE 'Blumenau%' THEN 'SC'
  WHEN cidade ILIKE 'Chapecó%' OR cidade ILIKE 'Chapeco%' THEN 'SC'
  WHEN cidade ILIKE 'Pelotas%' THEN 'RS'
  WHEN cidade ILIKE 'Canoas%' THEN 'RS'
  WHEN cidade ILIKE 'Niterói%' OR cidade ILIKE 'Niteroi%' THEN 'RJ'
  WHEN cidade ILIKE 'Olinda%' THEN 'PE'
  WHEN cidade ILIKE 'Caruaru%' THEN 'PE'
  WHEN cidade ILIKE 'Recife%' THEN 'PE'
  WHEN cidade ILIKE 'Salvador%' THEN 'BA'
  WHEN cidade ILIKE 'Fortaleza%' THEN 'CE'
  WHEN cidade ILIKE 'Brasília%' OR cidade ILIKE 'Brasilia%' THEN 'DF'
  WHEN cidade ILIKE 'Goiânia%' OR cidade ILIKE 'Goiania%' THEN 'GO'
  WHEN cidade ILIKE 'Manaus%' THEN 'AM'
  WHEN cidade ILIKE 'Belém%' OR cidade ILIKE 'Belem%' THEN 'PA'
  WHEN cidade ILIKE 'Maceió%' OR cidade ILIKE 'Maceio%' THEN 'AL'
  WHEN cidade ILIKE 'Macapá%' OR cidade ILIKE 'Macapa%' THEN 'AP'
  WHEN cidade ILIKE 'Cuiabá%' OR cidade ILIKE 'Cuiaba%' THEN 'MT'
  WHEN cidade ILIKE 'São Luís%' OR cidade ILIKE 'Sao Luis%' THEN 'MA'
  WHEN cidade ILIKE 'Teresina%' THEN 'PI'
  WHEN cidade ILIKE 'Natal%' THEN 'RN'
  WHEN cidade ILIKE 'Boa Vista%' THEN 'RR'
  WHEN cidade ILIKE 'Aracaju%' THEN 'SE'
  WHEN cidade ILIKE 'Palmas%' THEN 'TO'
  WHEN cidade ILIKE 'Vitória%' OR cidade ILIKE 'Vitoria%' THEN 'ES'
  WHEN cidade ILIKE 'Madrid%' THEN 'ES'
  WHEN cidade ILIKE 'Barcelona%' THEN 'ES'
  WHEN cidade ILIKE 'Valencia%' THEN 'ES'
  WHEN cidade ILIKE 'Sevilla%' THEN 'ES'
  WHEN cidade ILIKE 'Lisboa%' THEN 'PT'
  WHEN cidade ILIKE 'Porto%' THEN 'PT'
  WHEN cidade ILIKE 'Miami%' THEN 'US'
  WHEN cidade ~* '(^|[,\s·/-])(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\s*$'
    THEN upper(substring(cidade from '([A-Za-z]{2})\s*$'))
  ELSE estado
END
WHERE estado = '';

CREATE TABLE IF NOT EXISTS public.radar_varredura_ponteiro (
  id text PRIMARY KEY,
  indice integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.radar_varredura_ponteiro (id, indice)
VALUES ('brasil', 0)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.radar_varredura_ponteiro ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.radar_varredura_ponteiro IS
  'Ponteiro da fila de 60 cidades do abastecimento nacional. O app avança 3 cidades por execução.';
