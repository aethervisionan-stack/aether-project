# Migration: Pix direto em `public.sites`

Adiciona colunas para o lojista receber via Pix (QR BR Code / EMV) com **0% de comissão** da plataforma.

## Colunas

| Coluna | Uso |
|--------|-----|
| `pix_tipo` | `cpf` \| `cnpj` \| `email` \| `telefone` \| `aleatoria` |
| `pix_chave` | Chave Pix do lojista |
| `pix_titular_nome` | Nome do titular (EMV tag 59) |
| `pix_cidade` | Cidade do recebedor (EMV tag 60) |

Os mesmos valores também são gravados em `conteudo_json` (`chavePix`, `pixTipo`, `pixTitularNome`, `pixCidade`) para o checkout da vitrine.

## Como aplicar

### Opção A — CLI Supabase

```bash
supabase db push
# ou
supabase migration up
```

Arquivo: `supabase/migrations/20260407_sites_pix_direto.sql`

### Opção B — Dashboard (CLI indisponível)

1. Abra o [Supabase Dashboard](https://supabase.com/dashboard) → projeto → **SQL Editor**.
2. Cole o conteúdo de `docs/20260407_sites_pix_direto.sql` (mesmo SQL da migration).
3. Execute (**Run**).
4. Confirme as colunas em **Table Editor** → `sites`.

O app continua salvando em `conteudo_json` mesmo antes da migration; as colunas top-level passam a ser preenchidas assim que existirem.
