# Sistema de Afiliados / Parceiros (Vitrine)

## Precificação

| Caminho | Ativação Stripe | Mensal (após 30 dias) |
| --- | --- | --- |
| Direto (sem `afiliado_ref`) | R$ 150 (`unit_amount: 15000`) | R$ 50 (`5000`) |
| Via afiliado (`afiliado_ref` ativo) | R$ 200 (`unit_amount: 20000`) | R$ 50 (`5000`) — 100% plataforma |

Na venda via afiliado, da ativação de R$ 200: domínio/taxas plataforma + **comissão VIP dinâmica** (R$ 150–R$ 180) no saldo Pix do parceiro.

## VIP Black Premium (1–7)

| Nível | Vendas | Comissão | Recompensa |
| --- | --- | --- | --- |
| VIP1 Bronze | 0–4 | R$ 150 | Kit Pro + Gerador IA |
| VIP2 Silver | 5+ | R$ 150 | R$ 250 extras Pix + Saque Prioritário |
| VIP3 Gold | 15+ | R$ 155 | R$ 600 extras + 1 Site/Loja Grátis Vitalício |
| VIP4 Platinum | 30+ | R$ 160 | R$ 1.500 extras + Placa Platinum |
| VIP5 Emerald | 60+ | R$ 165 | R$ 3.500 extras (ou iPhone/Notebook) |
| VIP6 Ruby | 120+ | R$ 170 | R$ 8.000 extras + Viagem All-Inclusive |
| VIP7 Black Diamond | 250+ | R$ 180 | R$ 20.000 extras (ou Moto 0km) + Troféu |

Resgates VIP: botão dourado no painel → `/api/afiliados/vip-resgatar` (persiste em `afiliados.vip_resgates` se migration `20260323_afiliados_vip_resgates.sql` aplicada; senão localStorage + aviso).

## Pódio mensal Top 1–3

🥇 R$ 3.000 · 🥈 R$ 1.500 · 🥉 R$ 750 — ranking Top 10 no painel (dados reais do mês quando houver; caso contrário demo honesta).

## Tracking

1. Usuário acessa `/?ref=CODIGO` (ex.: `/?ref=PARCEIRO10`).
2. `AfiliadoRefCapture` grava `afiliado_ref` em **localStorage** + **cookie 30 dias**.
3. Ao criar site na home, `SiteGeneratorForm` envia `afiliado_ref` → `/api/generate-site` persiste em `sites.conteudo_json`.
4. `/api/stripe/checkout` lê o ref do site (ou body), aplica preço dinâmico e metadados Stripe (`afiliado_ref`, `comissao` / `comissao_afiliado`).
5. Webhook `/api/webhooks/stripe` + `/api/stripe/verify-session` ativam o site e marcam `comissao_status: "liberado"`.

## Painel `/afiliados`

- Login Supabase Auth (mesmo do `/painel`).
- Auto-gera código `PARCEIRO-XXXX`.
- Link de indicação, copiar, “Criar Site/Loja para um Cliente Agora”.
- Cadastro chave Pix + Solicitar Saque via Pix.
- Dashboard: sites / vendas / saldo + tabela de clientes + 3 scripts.

## Migration Supabase

Arquivo: `supabase/migrations/20260322_afiliados.sql`

Cria:

- `public.afiliados` — perfil do parceiro (código, Pix)
- `public.afiliado_saques` — solicitações de saque

Se a migration ainda não foi aplicada no projeto remoto, o app:

- gera um código soft estável por `user_id`;
- continua rastreando vendas via `conteudo_json.afiliado_ref`;
- exige a migration para **salvar Pix** e **solicitar saque**.

### Como aplicar

No SQL Editor do Supabase (ou CLI):

```bash
# cole o conteúdo de supabase/migrations/20260322_afiliados.sql
```

## Como testar (localhost:3010)

1. `npm run dev` → http://localhost:3010
2. Abra `http://localhost:3010/?ref=PARCEIRO10` — confira `localStorage.afiliado_ref` e cookie.
3. Header esquerdo: botão **Seja um Parceiro**.
4. `/afiliados` — login → código + link.
5. Crie um site com ref ativo → em `conteudo_json` deve existir `afiliado_ref`.
6. Em `/preview/[id]`, a barra deve mostrar **R$ 200** (não R$ 150).
7. Checkout Stripe (ou simular publicação) libera comissão no painel do parceiro.
