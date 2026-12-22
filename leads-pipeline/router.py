"""Atribui leads novos sem chip em round-robin CHIP_1..CHIP_6 e monta a fila."""

from __future__ import annotations

import argparse
import random
from datetime import datetime
from pathlib import Path
from typing import Any

from json_db import (
    FILA_DISPARO_PATH,
    append_log,
    ensure_project_storage,
    env_get,
    env_int,
    is_blacklisted,
    load_json,
    load_leads_db,
    load_scripts_venda,
    save_json,
    save_leads_db,
    utc_now_iso,
)

PROJECT_ROOT = Path(__file__).resolve().parent
DATA_DIR = PROJECT_ROOT / "data"
BACKUP_DIR = DATA_DIR / "backups"

CHIP_NAMES = ("CHIP_1", "CHIP_2", "CHIP_3", "CHIP_4", "CHIP_5", "CHIP_6")


def chip_labels() -> list[str]:
    labels: list[str] = []
    for name in CHIP_NAMES:
        labels.append(env_get(name, name) or name)
    return labels


def _today_local() -> str:
    return datetime.now().strftime("%Y-%m-%d")


def _assigned_today_counts(leads: dict[str, Any], chips: list[str]) -> dict[str, int]:
    counts = {chip: 0 for chip in chips}
    today = _today_local()
    for lead in leads.values():
        if not isinstance(lead, dict):
            continue
        chip = lead.get("chip")
        if chip not in counts:
            continue
        assigned_at = str(lead.get("atribuido_em") or lead.get("atualizado_em") or "")
        if assigned_at.startswith(today) or str(lead.get("atribuido_dia") or "") == today:
            counts[chip] += 1
        elif lead.get("status") in {"na_fila", "enviado", "atribuido"}:
            counts[chip] += 1
    return counts


def _render_scripts(lead: dict[str, Any], scripts: dict[str, Any]) -> dict[str, str]:
    keywords = ", ".join(lead.get("keywords") or []) or "mercado"
    mapping = {
        "nome": lead.get("nome") or "tudo bem",
        "keywords": keywords,
        "telefone": lead.get("telefone_e164") or "",
    }
    rendered: dict[str, str] = {}
    for key in ("abertura", "ancoragem", "cta"):
        template = str(scripts.get(key) or "")
        try:
            rendered[key] = template.format(**mapping)
        except (KeyError, ValueError):
            rendered[key] = template
    return rendered


def route_leads(*, dry_run: bool = False, rng: random.Random | None = None) -> dict[str, Any]:
    ensure_project_storage()
    rng = rng or random.Random()
    chips = chip_labels()
    limit = max(0, env_int("LIMITE_DIARIO_POR_CHIP", 40))
    delay_min = max(0, env_int("DELAY_MIN_SEG", 45))
    delay_max = max(delay_min, env_int("DELAY_MAX_SEG", 120))
    db = load_leads_db()
    scripts = load_scripts_venda()
    counts = _assigned_today_counts(db, chips)
    existing_queue = load_json(FILA_DISPARO_PATH, [])
    if not isinstance(existing_queue, list):
        existing_queue = []

    pending = []
    for phone, lead in db.items():
        if not isinstance(lead, dict):
            continue
        if is_blacklisted(phone) or lead.get("status") == "opt_out":
            continue
        if lead.get("status") != "novo":
            continue
        if lead.get("chip"):
            continue
        pending.append(lead)
    pending.sort(key=lambda item: (-int(item.get("score_intencao") or 0), str(item.get("telefone_e164"))))

    queue: list[dict[str, Any]] = []
    chip_index = 0
    assigned = 0
    skipped_limit = 0
    offset = 0
    now = utc_now_iso()
    today = _today_local()

    for lead in pending:
        chosen = None
        for _ in range(len(chips)):
            chip = chips[chip_index % len(chips)]
            chip_index += 1
            if counts.get(chip, 0) < limit:
                chosen = chip
                break
        if not chosen:
            skipped_limit += 1
            continue
        delay = rng.randint(delay_min, delay_max) if delay_max >= delay_min else delay_min
        offset += delay
        phone = str(lead.get("telefone_e164"))
        lead["chip"] = chosen
        lead["status"] = "na_fila"
        lead["atribuido_em"] = now
        lead["atribuido_dia"] = today
        lead["atualizado_em"] = now
        db[phone] = lead
        counts[chosen] = counts.get(chosen, 0) + 1
        assigned += 1
        item = {
            "telefone_e164": phone,
            "nome": lead.get("nome") or "",
            "chip": chosen,
            "score_intencao": lead.get("score_intencao") or 0,
            "delay_seg": delay,
            "agendado_offset_seg": offset,
            "status": "dry_run" if dry_run else "pendente",
            "dry_run": bool(dry_run),
            "mensagens": _render_scripts(lead, scripts),
            "criado_em": now,
        }
        queue.append(item)
        append_log(
            {
                "evento": "fila_dry_run" if dry_run else "fila_pendente",
                "telefone_e164": phone,
                "chip": chosen,
                "enviado": False,
                "dry_run": bool(dry_run),
            }
        )

    save_leads_db(db)
    save_json(FILA_DISPARO_PATH, queue)
    return {
        "atribuidos": assigned,
        "fila": len(queue),
        "sem_capacidade": skipped_limit,
        "limite_diario_por_chip": limit,
        "dry_run": bool(dry_run),
        "chips": counts,
        "fila_anterior": len(existing_queue),
    }


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Monta data/fila_disparo.json")
    parser.add_argument("--dry-run", action="store_true", help="Não realiza envio real")
    return parser


def main() -> int:
    ensure_project_storage()
    args = build_parser().parse_args()
    result = route_leads(dry_run=args.dry_run)
    print(
        f"Router: atribuidos={result['atribuidos']} fila={result['fila']} "
        f"dry_run={result['dry_run']} -> {FILA_DISPARO_PATH}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
