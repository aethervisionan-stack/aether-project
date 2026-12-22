"""Painel CLI: totais, status, contagem por chip e exportação de leads prontos."""

from __future__ import annotations

import argparse
import csv
import io
from collections import Counter
from pathlib import Path
from typing import Any

from json_db import (
    FILA_DISPARO_PATH,
    LEADS_PRONTOS_CSV_PATH,
    LEADS_PRONTOS_JSON_PATH,
    atomic_write_text,
    ensure_project_storage,
    is_blacklisted,
    list_leads,
    load_json,
    maybe_daily_backup,
    save_json,
)

PROJECT_ROOT = Path(__file__).resolve().parent
DATA_DIR = PROJECT_ROOT / "data"
BACKUP_DIR = DATA_DIR / "backups"

EXPORT_FIELDS = [
    "telefone_e164",
    "nome",
    "status",
    "chip",
    "score_intencao",
    "whatsapp",
    "opt_in",
    "fonte",
    "keywords",
]


def ready_leads(leads: list[dict[str, Any]]) -> list[dict[str, Any]]:
    ready: list[dict[str, Any]] = []
    for lead in leads:
        phone = str(lead.get("telefone_e164") or "")
        if is_blacklisted(phone) or lead.get("status") == "opt_out":
            continue
        if lead.get("status") in {"novo", "na_fila", "atribuido"}:
            ready.append(lead)
    ready.sort(key=lambda item: (-int(item.get("score_intencao") or 0), str(item.get("telefone_e164"))))
    return ready


def export_ready(leads: list[dict[str, Any]]) -> None:
    ensure_project_storage()
    maybe_daily_backup()
    payload = []
    for lead in leads:
        payload.append(
            {
                "telefone_e164": lead.get("telefone_e164"),
                "nome": lead.get("nome"),
                "status": lead.get("status"),
                "chip": lead.get("chip"),
                "score_intencao": lead.get("score_intencao"),
                "whatsapp": lead.get("whatsapp"),
                "opt_in": lead.get("opt_in"),
                "fonte": lead.get("fonte"),
                "keywords": lead.get("keywords") or [],
                "texto_publico": lead.get("texto_publico") or "",
            }
        )
    save_json(LEADS_PRONTOS_JSON_PATH, payload)

    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=EXPORT_FIELDS, extrasaction="ignore")
    writer.writeheader()
    for item in payload:
        row = dict(item)
        row["keywords"] = "|".join(item.get("keywords") or [])
        writer.writerow(row)
    atomic_write_text(LEADS_PRONTOS_CSV_PATH, buffer.getvalue())


def summarize() -> dict[str, Any]:
    ensure_project_storage()
    leads = list_leads()
    status_counts = Counter(str(lead.get("status") or "indefinido") for lead in leads)
    chip_counts = Counter(str(lead.get("chip") or "sem_chip") for lead in leads)
    fila = load_json(FILA_DISPARO_PATH, [])
    if not isinstance(fila, list):
        fila = []
    scores = [int(lead.get("score_intencao") or 0) for lead in leads]
    avg_score = round(sum(scores) / len(scores), 1) if scores else 0
    return {
        "total": len(leads),
        "status": dict(status_counts),
        "chips": dict(chip_counts),
        "fila": len(fila),
        "score_medio": avg_score,
        "prontos": len(ready_leads(leads)),
    }


def print_dashboard(summary: dict[str, Any]) -> None:
    print("=== Dashboard de leads ===")
    print(f"Total: {summary['total']}")
    print(f"Score médio: {summary['score_medio']}")
    print(f"Fila de disparo: {summary['fila']}")
    print(f"Prontos para exportação: {summary['prontos']}")
    print("Status:")
    if summary["status"]:
        for status, count in sorted(summary["status"].items()):
            print(f"  {status}: {count}")
    else:
        print("  (vazio)")
    print("Chips:")
    if summary["chips"]:
        for chip, count in sorted(summary["chips"].items()):
            print(f"  {chip}: {count}")
    else:
        print("  (vazio)")
    print(f"Export JSON: {LEADS_PRONTOS_JSON_PATH}")
    print(f"Export CSV:  {LEADS_PRONTOS_CSV_PATH}")


def run_dashboard(*, export: bool = True) -> dict[str, Any]:
    ensure_project_storage()
    leads = list_leads()
    summary = summarize()
    if export:
        export_ready(ready_leads(leads))
    print_dashboard(summary)
    return summary


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Dashboard CLI de leads")
    parser.add_argument("--no-export", action="store_true", help="Só mostra o painel, sem exportar")
    return parser


def main() -> int:
    ensure_project_storage()
    args = build_parser().parse_args()
    run_dashboard(export=not args.no_export)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
