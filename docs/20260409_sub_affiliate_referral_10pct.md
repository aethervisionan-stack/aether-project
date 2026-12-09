# Migration: sub-afiliados 10% sobre ganho líquido

**Arquivo SQL (Dashboard):** `docs/20260409_sub_affiliate_referral_10pct.sql`  
**Migration:** `supabase/migrations/20260409_sub_affiliate_referral_10pct.sql`

## O que faz

1. `afiliados.referred_by` — código do indicador (1 nível); backfill a partir de `indicado_por_codigo`
2. `partner_commissions.commission_type` — `affiliate_commission` | `sub_affiliate_bonus`
3. `partner_commissions.net_affiliate_commission_cents` — base líquida do cálculo de 10%
4. `partner_commissions.source_ref_code` — afiliado que gerou o ganho líquido

## Fluxo

- Convite: `https://mynewstore.com.br/parceiros?ref={codigo}` (também `?convite=`)
- Stripe `invoice.paid` credita o líquido do afiliado; se ele tem `referred_by`, o indicador recebe **10% desse líquido** com `status = pendente_garantia` e `available_at = now() + 7 days`
- Idempotência do bônus: `invoice_id = '{source_invoice_id}__sub_affiliate_bonus'`

## Como aplicar no Supabase Dashboard

1. Abra **SQL Editor**
2. Cole o conteúdo de `docs/20260409_sub_affiliate_referral_10pct.sql`
3. Run
4. Confirme em **Table Editor** → `afiliados.referred_by` e `partner_commissions.commission_type`
