# Migration: trava 7 dias (CDC Art. 49) em `partner_commissions`

Comissões recorrentes (R$ 20) entram com `status = pendente_garantia` e `available_at = created_at + 7 days`. Só depois passam ao **saldo disponível** e podem ser sacadas.

## Colunas / status

| Campo | Uso |
|-------|-----|
| `available_at` | Timestamp de liberação para saque (`created_at + 7 dias`) |
| `status` | Inclui `pendente_garantia` além de `liberado` / `solicitado` / `pago` / `cancelado` |

Carteira no painel `/parceiros`:

- **Saldo disponível** — saque permitido
- **Em liberação** — dentro da janela CDC Art. 49
- Histórico: badge **âmbar** (countdown) / **verde** (disponível)
- Texto legal: Art. 49 + parágrafo único (Lei 8.078/90)

`POST /api/afiliados/saque` só considera comissões com `available_at <= now()`.

## Como aplicar

### Opção A — CLI Supabase

```bash
supabase db push
# ou
supabase migration up
```

Arquivo: `supabase/migrations/20260408_partner_commissions_garantia_7d.sql`

### Opção B — Dashboard (CLI indisponível)

1. Abra o [Supabase Dashboard](https://supabase.com/dashboard) → projeto → **SQL Editor**.
2. Cole o conteúdo de `docs/20260408_partner_commissions_garantia_7d.sql` (mesmo SQL da migration).
3. Execute (**Run**).
4. Confirme em **Table Editor** → `partner_commissions`: coluna `available_at` e status `pendente_garantia` no check.

Linhas antigas com `liberado` recebem `available_at = created_at` (já sacáveis). Novos créditos usam a trava de 7 dias.
