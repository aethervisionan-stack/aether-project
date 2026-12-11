# Migration: Meta Pixel + GA4 em `public.sites`

IDs opcionais de marketing por loja. Quando preenchidos no `/painel`, a vitrine `/loja/[slug]` injeta os scripts oficiais e dispara PageView, AddToCart, Purchase e Schedule.

## Colunas

| Coluna | Uso |
|--------|-----|
| `meta_pixel_id` | Meta (Facebook) Pixel ID (só dígitos) |
| `ga4_measurement_id` | Google Analytics 4 Measurement ID (`G-…`) |

Os mesmos valores também são gravados em `conteudo_json` (`metaPixelId`, `ga4MeasurementId`) para a vitrine continuar funcionando antes da migration.

## Como aplicar

### Opção A — CLI Supabase

```bash
supabase db push
# ou
supabase migration up
```

Arquivo: `supabase/migrations/20260411_sites_marketing_pixels.sql`

### Opção B — Dashboard (CLI indisponível)

1. Abra o [Supabase Dashboard](https://supabase.com/dashboard) → projeto → **SQL Editor**.
2. Cole o conteúdo de `docs/20260411_sites_marketing_pixels.sql` (mesmo SQL da migration).
3. Execute (**Run**).
4. Confirme as colunas em **Table Editor** → `sites`.

O app continua salvando em `conteudo_json` mesmo antes da migration; as colunas top-level passam a ser preenchidas assim que existirem.
