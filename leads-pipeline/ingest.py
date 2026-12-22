"""Normaliza telefones para E.164 (+55), filtra blacklist e grava leads_db.json."""

from __future__ import annotations

import argparse
from pathlib import Path
from typing import Any

from json_db import (
    COLETADOS_PATH,
    SAMPLE_LEADS_PATH,
    ensure_project_storage,
    is_blacklisted,
    load_json,
    load_leads_db,
    normalize_e164_br,
    save_leads_db,
    utc_now_iso,
)

PROJECT_ROOT = Path(__file__).resolve().parent
DATA_DIR = PROJECT_ROOT / "data"
BACKUP_DIR = DATA_DIR / "backups"

KEYWORD_WEIGHTS = {
    "Forex": 10,
    "MT5": 10,
    "mercado aberto": 8,
    "XAUUSD": 8,
    "EURUSD": 8,
    "USTEC": 8,
    "US30": 8,
    "SMC": 8,
    "FVG": 8,
}


def compute_score_intencao(record: dict[str, Any]) -> int:
    score = 0
    if record.get("opt_in"):
        score += 25
    if record.get("whatsapp"):
        score += 15
    if record.get("telefone_e164") or record.get("telefone"):
        score += 10
    fonte = str(record.get("fonte") or "")
    if fonte in {"sample_opt_in", "csv_opt_in", "json_opt_in", "webhook_opt_in"}:
        score += 10
    keywords = record.get("keywords") or []
    if not keywords:
        texto = str(record.get("texto_publico") or "")
        keywords = [key for key in KEYWORD_WEIGHTS if key.lower() in texto.lower()]
    for keyword in keywords:
        score += KEYWORD_WEIGHTS.get(str(keyword), 4)
    if score < 0:
        return 0
    if score > 100:
        return 100
    return score


def ingest_records(records: list[dict[str, Any]]) -> dict[str, int]:
    ensure_project_storage()
    db = load_leads_db()
    stats = {
        "lidos": 0,
        "gravados": 0,
        "atualizados": 0,
        "invalidos": 0,
        "blacklist": 0,
        "opt_out_preservado": 0,
        "duplicados_lote": 0,
    }
    seen_batch: set[str] = set()
    now = utc_now_iso()

    for record in records:
        stats["lidos"] += 1
        phone = normalize_e164_br(
            str(record.get("telefone_e164") or record.get("telefone") or "")
        )
        if not phone:
            stats["invalidos"] += 1
            continue
        if phone in seen_batch:
            stats["duplicados_lote"] += 1
            continue
        seen_batch.add(phone)
        if is_blacklisted(phone):
            stats["blacklist"] += 1
            existing = db.get(phone)
            if isinstance(existing, dict):
                existing["status"] = "opt_out"
                existing["chip"] = None
                existing["atualizado_em"] = now
                db[phone] = existing
            continue
        existing = db.get(phone) if isinstance(db.get(phone), dict) else None
        if existing and existing.get("status") == "opt_out":
            stats["opt_out_preservado"] += 1
            continue

        score = compute_score_intencao({**record, "telefone_e164": phone})
        lead = {
            "nome": str(record.get("nome") or (existing or {}).get("nome") or ""),
            "telefone_e164": phone,
            "whatsapp": bool(record.get("whatsapp")),
            "opt_in": bool(record.get("opt_in")),
            "fonte": str(record.get("fonte") or ""),
            "origem": str(record.get("origem") or ""),
            "texto_publico": str(record.get("texto_publico") or ""),
            "keywords": list(record.get("keywords") or []),
            "score_intencao": score,
            "status": (existing or {}).get("status") or "novo",
            "chip": (existing or {}).get("chip"),
            "criado_em": (existing or {}).get("criado_em") or now,
            "atualizado_em": now,
        }
        if existing:
            if existing.get("status") not in {None, "", "novo"}:
                lead["status"] = existing.get("status")
                lead["chip"] = existing.get("chip")
            stats["atualizados"] += 1
        else:
            stats["gravados"] += 1
        db[phone] = lead

    save_leads_db(db)
    return stats


def load_input_records(path: Path | None = None) -> list[dict[str, Any]]:
    ensure_project_storage()
    source = path or COLETADOS_PATH
    payload = load_json(source, [])
    if isinstance(payload, list):
        return [item for item in payload if isinstance(item, dict)]
    return []


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Ingere leads coletados em data/leads_db.json")
    parser.add_argument("--input", default="", help="JSON de entrada (padrão: data/coletados.json)")
    parser.add_argument("--seed", action="store_true", help="Usa data/sample_leads.json se coletados estiver vazio")
    return parser


def main() -> int:
    ensure_project_storage()
    args = build_parser().parse_args()
    path = Path(args.input) if args.input else COLETADOS_PATH
    if args.input and not path.is_absolute():
        path = (PROJECT_ROOT / path).resolve()
    records = load_input_records(path)
    if args.seed and not records:
        records = load_input_records(SAMPLE_LEADS_PATH)
    stats = ingest_records(records)
    print(
        "Ingestão: "
        f"lidos={stats['lidos']} gravados={stats['gravados']} "
        f"atualizados={stats['atualizados']} blacklist={stats['blacklist']} "
        f"invalidos={stats['invalidos']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
