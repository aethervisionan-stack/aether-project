# Sistema de Afiliados / Parceiros (Vitrine)

## Precificação

| Caminho | Ativação Stripe | Mensal (após 30 dias) |
| --- | --- | --- |
| Direto (sem `afiliado_ref`) | R$ 150 (`unit_amount: 15000`) | R$ 50 (`5000`) |
| Via afiliado (`afiliado_ref` ativo) | R$ 200 (`unit_amount: 20000`) | R$ 50 (`5000`) — 100% plataforma |

Na venda via afiliado, da ativação de R$ 200: **R$ 50** domínio/taxas plataforma + **R$ 150** saldo Pix do parceiro.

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
