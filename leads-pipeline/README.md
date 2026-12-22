# Pipeline local de leads (Python 3.11)

Projeto de coleta, ingestão, roteamento e painel CLI. Todos os dados ficam em `data/` dentro desta pasta. Compatível com Windows PowerShell.

O repositório já contém outro sistema; este pipeline vive só em `leads-pipeline/`.

## Regras

- Coleta apenas contatos publicados em fonte pública visível ou vindos de opt-in (JSON, CSV, webhook em arquivo).
- Não faz bypass de login, CAPTCHA nem scraping privado.
- Telefone ou WhatsApp só entra se estiver visível no texto.
- Quem pediu `SAIR` fica em `data/opt_out_blacklist.json` e não é reativado nem sobrescrito.
- Gravação JSON atômica (`.tmp` + replace) e backup diário em `data/backups/`.
- `--dry-run` monta a fila e **não envia** mensagem real. Este projeto não dispara WhatsApp.

## Windows PowerShell

```powershell
cd leads-pipeline
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
python run_pipeline.py --seed --dry-run
python dashboard_cli.py
```

Módulos isolados:

```powershell
python collector.py --seed
python ingest.py
python router.py --dry-run
python dashboard_cli.py
```

Coleta extra (opt-in local ou URL pública):

```powershell
python run_pipeline.py --dry-run --json data\webhook_leads.json
python run_pipeline.py --dry-run --csv .\meus_optin.csv
python run_pipeline.py --dry-run --url https://exemplo.publico/pagina
```

A URL precisa ser página pública. O coletor só lê o texto visível e só guarda telefone se ele aparecer nesse texto.

## Arquivos de dados

| Arquivo | Função |
| --- | --- |
| `data/leads_db.json` | Base deduplicada por `telefone_e164` (`+55...`) |
| `data/logs_envio.json` | Log da fila (sem envio real no dry-run) |
| `data/opt_out_blacklist.json` | Telefones que pediram SAIR |
| `data/scripts_venda.json` | Modelos `abertura`, `ancoragem`, `cta` |
| `data/sample_leads.json` | 5 registros fictícios para `--seed` |
| `data/fila_disparo.json` | Fila round-robin CHIP_1..CHIP_6 |
| `data/leads_prontos.json` | Exportação do painel |
| `data/leads_prontos.csv` | Exportação CSV do painel |

`json_db.ensure_project_storage()` cria `data/` e `data/backups/` e recria qualquer JSON padrão que estiver faltando.

## Score e fila

`score_intencao` vai de 0 a 100 (opt-in, WhatsApp visível, palavras-chave Forex/MT5/mercado aberto/XAUUSD/EURUSD/USTEC/US30/SMC/FVG).

O roteador pega leads com `status=novo` e sem chip, distribui em round-robin, respeita `LIMITE_DIARIO_POR_CHIP` e grava delays entre `DELAY_MIN_SEG` e `DELAY_MAX_SEG`.
