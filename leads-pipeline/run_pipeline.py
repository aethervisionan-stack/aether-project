"""Orquestra ensure_project_storage -> collector -> ingest -> router -> dashboard."""

from __future__ import annotations

import argparse
from pathlib import Path

from collector import collect
from dashboard_cli import run_dashboard
from ingest import ingest_records
from json_db import ensure_project_storage
from router import route_leads

PROJECT_ROOT = Path(__file__).resolve().parent
DATA_DIR = PROJECT_ROOT / "data"
BACKUP_DIR = DATA_DIR / "backups"


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Pipeline local de leads (JSON em data/).")
    parser.add_argument("--dry-run", action="store_true", help="Monta a fila sem envio real")
    parser.add_argument("--seed", action="store_true", help="Inclui data/sample_leads.json")
    parser.add_argument("--json", action="append", default=[], help="JSON opt-in local")
    parser.add_argument("--csv", action="append", default=[], help="CSV opt-in local")
    parser.add_argument("--url", action="append", default=[], help="URL pública http(s)")
    return parser


def _resolve_inputs(items: list[str]) -> list[Path]:
    paths: list[Path] = []
    for item in items:
        path = Path(item)
        if not path.is_absolute():
            path = (PROJECT_ROOT / path).resolve()
        paths.append(path)
    return paths


def run_pipeline(
    *,
    dry_run: bool = False,
    seed: bool = False,
    json_paths: list[Path] | None = None,
    csv_paths: list[Path] | None = None,
    urls: list[str] | None = None,
) -> int:
    ensure_project_storage()
    print(f"PROJECT_ROOT={PROJECT_ROOT}")
    print(f"DATA_DIR={DATA_DIR}")
    records = collect(
        seed=seed,
        json_paths=json_paths or [],
        csv_paths=csv_paths or [],
        urls=urls or [],
    )
    print(f"Coletor: {len(records)} registro(s)")
    stats = ingest_records(records)
    print(
        "Ingestão: "
        f"gravados={stats['gravados']} atualizados={stats['atualizados']} "
        f"blacklist={stats['blacklist']} invalidos={stats['invalidos']}"
    )
    routed = route_leads(dry_run=dry_run)
    print(
        f"Router: atribuidos={routed['atribuidos']} fila={routed['fila']} "
        f"dry_run={routed['dry_run']}"
    )
    if dry_run:
        print("Dry-run ativo: nenhum envio outbound real foi feito.")
    run_dashboard(export=True)
    return 0


def main() -> int:
    args = build_parser().parse_args()
    return run_pipeline(
        dry_run=args.dry_run,
        seed=args.seed,
        json_paths=_resolve_inputs(args.json),
        csv_paths=_resolve_inputs(args.csv),
        urls=args.url,
    )


if __name__ == "__main__":
    raise SystemExit(main())
