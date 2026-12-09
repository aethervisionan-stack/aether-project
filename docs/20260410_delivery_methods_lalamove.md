# Delivery Module — motoboy, pickup, Lalamove BYOA (Uber Em breve)

## SQL
Paste: `docs/20260410_delivery_methods_lalamove.sql`  
Repo migration: `supabase/migrations/20260410_delivery_methods_lalamove.sql`

## New `sites` columns
| Column | Notes |
|---|---|
| `own_delivery_enabled` | Motoboy local toggle |
| `pickup_enabled` | Retirada no balcão |
| `own_delivery_free_threshold` | cents (default 6000 = R$60) |
| `own_delivery_eta_min` / `eta_max` | e.g. 30–45 |
| `lalamove_enabled` | merchant BYOA |
| `lalamove_api_key` | pk_test_ / pk_prod_ |
| `lalamove_api_secret` | AES-GCM `enc:v1:…` via app |
| `lalamove_market` | BR_SAO, BR_RIO, BR_BHZ, BR_CUR, BR_POA, BR_BSB, … |

API Market header is always `BR` (Lalamove Brazil). City codes are UX + metadata.

## Endpoints
- `POST /api/lojista/uber-direct` — save logística (extended)
- `POST /api/entregas/lalamove` — `action=quote|create` (HMAC SHA-256)
- `GET /api/lojista/pedidos` — recent orders + 1-click dispatch UI

## Secrets
Never log Lalamove API secrets. Encrypt with `encryptSecret` (`UBER_DIRECT_ENCRYPTION_KEY` / session secret).

## Checkout
Shows only enabled methods: own fixed fee, pickup (store address), Lalamove when configured. Freight added to Pix/Card/WhatsApp totals. Uber Direct card is Em breve in painel; not offered at checkout while scopes pending.
