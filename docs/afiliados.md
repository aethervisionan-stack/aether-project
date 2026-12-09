# Sistema de Afiliados / Parceiros (Vitrine)

## Precificação

| Caminho | Ativação Stripe | Mensal (após 30 dias) |
| --- | --- | --- |
| Direto (sem `afiliado_ref`) | R$ 150 (`unit_amount: 15000`) | R$ 70 (`STRIPE_PRICE_ID` ou `7000`) |
| Via afiliado (`afiliado_ref` / `ref_code` ativo) | R$ 200 (`unit_amount: 20000`) | R$ 70 (`STRIPE_PRICE_ID` ou `7000`) = R$ 50 plataforma + **R$ 20 recorrente eterna** ao afiliado |

Checkout mensal: prefer `process.env.STRIPE_PRICE_ID` (Price R$ 70 no Dashboard); fallback `price_data.unit_amount = 7000`.  
Na venda via afiliado, da ativação de R$ 200: domínio/taxas plataforma + **comissão dinâmica VIP 1–7** (R$ 150–R$ 180) no saldo Pix do parceiro. Em cada `invoice.paid` de renovação mensal (`subscription_cycle`), credita **R$ 20,00** fixos em `partner_commissions` (idempotente por `invoice.id`).

## Plano de Carreira Partners (VIP 1–7)

| Patamar | Contas | Comissão | Bonificação |
| --- | --- | --- | --- |
| VIP 1 | 0–4 | R$ 150 | Kit Pro + Gerador IA |
| VIP 2 | 5+ | R$ 150 | +R$ 250 |
| VIP 3 | 15+ | R$ 155 | +R$ 600 + 1 licença vitalícia |
| VIP 4 | 30+ | R$ 160 | +R$ 1.500 |
| VIP 5 | 60+ | R$ 165 | +R$ 3.500 |
| VIP 6 | 120+ | R$ 170 | +R$ 8.000 |
| VIP 7 | 250+ | R$ 180 | +R$ 20.000 |

Resgates: **Resgatar Prêmio** → `/api/afiliados/vip-resgatar` (persiste em `afiliados.vip_resgates` se migration `20260323_afiliados_vip_resgates.sql` aplicada; senão localStorage + aviso).

## Ranking Oficial Top 10 — Premiação Trimestral

Badge: `🏆 Premiação Trimestral`  
Aviso de prêmios: `1º R$ 3.000 · 2º R$ 1.500 · 3º R$ 750`  
Empty state: `Nenhum parceiro no pódio deste trimestre ainda — faça sua primeira venda e conquiste o 1º lugar do ranking!`  
Só afiliados reais com vendas reais no trimestre (sem demos).

## Tracking

1. Usuário acessa `/?ref=CODIGO` (ex.: `/?ref=PARCEIRO10`).
2. `AfiliadoRefCapture` grava `afiliado_ref` em **localStorage** + **cookie 30 dias**.
3. Ao criar site na home, `SiteGeneratorForm` envia `afiliado_ref` → `/api/generate-site` persiste em `sites.conteudo_json`.
4. `/api/stripe/checkout` lê o ref do site (ou body), aplica preço dinâmico e metadados Stripe (`ref_code` + `afiliado_ref` na Session **e** em `subscription_data.metadata`, `comissao` / `comissao_afiliado`).
5. Webhook `/api/webhooks/stripe` + `/api/stripe/verify-session` ativam o site e marcam `comissao_status: "liberado"`. Renovações (`invoice.paid` / `subscription_cycle`) creditam R$ 20 em `partner_commissions` com status `pendente_garantia` e `available_at = created_at + 7 dias` (CDC Art. 49). Só entram no **saldo disponível** (e no `POST /api/afiliados/saque`) após a trava; até lá ficam em **em liberação**.

## Trava legal 7 dias (CDC Art. 49)

Migration: `supabase/migrations/20260408_partner_commissions_garantia_7d.sql`  
Dashboard paste: ver `docs/20260408_partner_commissions_garantia_7d.md` (e cópia SQL em `docs/20260408_partner_commissions_garantia_7d.sql`).

- Crédito: `status = pendente_garantia`, `available_at = created_at + 7 days`
- Carteira: **Disponível** vs **Em liberação**; badges âmbar (countdown) / verde (disponível)
- Saque: apenas valor ≤ saldo disponível (hold fora do saque)

## Painel `/parceiros` — Vitrine Partners (Apple)

Canonical: `/parceiros`. Legacy `/afiliados` redirects (query preserved). Calculator: 10 lojas = R$ 200/mês · 50 = R$ 1.000 · 100 = R$ 2.000.

- Login Supabase Auth (mesmo do `/painel`).
- Header sticky: Vitrine Partners · perfil/sair.
- Partner Card Space Black: código, VIP, Contas Ativadas, Saldo Pix, Transferir via Pix + chave.
- Bento VIP 1–7 com progresso iOS, comissões e bônus; Resgatar Prêmio.
- Ranking Top 10 (1º R$ 3.000 · 2º R$ 1.500 · 3º R$ 750).
- Prospecção: `?ref=`, WhatsApp por nome da loja, carteira de indicados.
- **Prévia Rápida:** modal Nome* · Nicho · Cor/tema · WhatsApp/Cidade opc. → `sites` com `status_pagamento=preview` + `conteudo_json` (`previa_slug`, `afiliado_id`, `afiliado_ref`, `nicho`). Link `/previa/[slug]?ref=CODIGO`. Lista Minhas Prévias: Copiar link / WhatsApp / Visualizar · Preencher passo a passo (wizard 3 etapas) · Enviar link cliente finalizar (`&ativar=1` → Stripe com ref).

## Migration prévias

Arquivo: `supabase/migrations/20260324_previas_afiliado.sql` (índice em `conteudo_json->>'previa_slug'`).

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
