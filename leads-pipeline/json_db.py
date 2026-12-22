"""Armazenamento JSON local, ancorado em PROJECT_ROOT / data.

Toda leitura ou escrita chama ensure_project_storage() antes de tocar o disco.
Gravações são atômicas (.tmp + os.replace) e há backup diário em data/backups/.
"""

from __future__ import annotations

import json
import os
import re
import shutil
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent
DATA_DIR = PROJECT_ROOT / "data"
BACKUP_DIR = DATA_DIR / "backups"

LEADS_DB_PATH = DATA_DIR / "leads_db.json"
LOGS_ENVIO_PATH = DATA_DIR / "logs_envio.json"
OPT_OUT_PATH = DATA_DIR / "opt_out_blacklist.json"
SCRIPTS_VENDA_PATH = DATA_DIR / "scripts_venda.json"
SAMPLE_LEADS_PATH = DATA_DIR / "sample_leads.json"
FILA_DISPARO_PATH = DATA_DIR / "fila_disparo.json"
LEADS_PRONTOS_JSON_PATH = DATA_DIR / "leads_prontos.json"
LEADS_PRONTOS_CSV_PATH = DATA_DIR / "leads_prontos.csv"
COLETADOS_PATH = DATA_DIR / "coletados.json"
BACKUP_STAMP_PATH = BACKUP_DIR / ".last_backup_date"

DEFAULT_SCRIPTS_VENDA = {
    "abertura": (
        "Olá, {nome}. Vi seu interesse público em {keywords}. "
        "Posso te enviar um resumo objetivo sobre o mercado e o MT5?"
    ),
    "ancoragem": (
        "Trabalhamos com leitura de contexto (SMC/FVG) em pares como "
        "EURUSD, XAUUSD, USTEC e US30, sempre com gestão de risco. "
        "Não há promessa de lucro."
    ),
    "cta": (
        "Se fizer sentido, responda SIM para receber o material. "
        "Se não quiser mais mensagens, responda SAIR."
    ),
}

DEFAULT_SAMPLE_LEADS = [
    {
        "nome": "Ana Souza",
        "telefone": "(11) 98765-0001",
        "whatsapp": True,
        "opt_in": True,
        "fonte": "sample_opt_in",
        "texto_publico": (
            "Lista opt-in fictícia: estudo Forex e MT5, acompanho EURUSD "
            "na abertura do mercado aberto."
        ),
        "keywords": ["Forex", "MT5", "EURUSD", "mercado aberto"],
    },
    {
        "nome": "Bruno Lima",
        "telefone": "21987650002",
        "whatsapp": True,
        "opt_in": True,
        "fonte": "sample_opt_in",
        "texto_publico": (
            "Cadastro de teste: opero XAUUSD com SMC e FVG no gráfico de 15 minutos."
        ),
        "keywords": ["XAUUSD", "SMC", "FVG"],
    },
    {
        "nome": "Carla Mendes",
        "telefone": "+55 31 98765-0003",
        "whatsapp": True,
        "opt_in": True,
        "fonte": "sample_opt_in",
        "texto_publico": (
            "Contato publicado em lista de estudo: USTEC, US30 e sessão de Nova York."
        ),
        "keywords": ["USTEC", "US30"],
    },
    {
        "nome": "Diego Alves",
        "telefone": "5541987650004",
        "whatsapp": False,
        "opt_in": True,
        "fonte": "sample_opt_in",
        "texto_publico": "Planilha local de opt-in: interesse em MT5 e Forex para estudo.",
        "keywords": ["MT5", "Forex"],
    },
    {
        "nome": "Elena Rocha",
        "telefone": "(51) 98765-0005",
        "whatsapp": True,
        "opt_in": True,
        "fonte": "sample_opt_in",
        "texto_publico": (
            "Webhook de teste: pediu material sobre FVG e EURUSD no mercado aberto."
        ),
        "keywords": ["FVG", "EURUSD", "mercado aberto"],
    },
]


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def today_stamp() -> str:
    return datetime.now().strftime("%Y-%m-%d")


def atomic_write_text(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_name(path.name + ".tmp")
    with open(tmp_path, "w", encoding="utf-8", newline="\n") as handle:
        handle.write(content)
        handle.flush()
        os.fsync(handle.fileno())
    os.replace(tmp_path, path)


def atomic_write_json(path: Path, payload: Any) -> None:
    text = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    atomic_write_text(path, text)


def _read_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    try:
        with open(path, "r", encoding="utf-8") as handle:
            return json.load(handle)
    except (OSError, json.JSONDecodeError):
        return default


def _ensure_json_file(path: Path, default: Any) -> None:
    if not path.exists():
        atomic_write_json(path, default)


def maybe_daily_backup() -> Path | None:
    """Copia os JSON de data/ para data/backups/AAAA-MM-DD/ uma vez por dia."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    stamp = today_stamp()
    last = ""
    if BACKUP_STAMP_PATH.exists():
        try:
            last = BACKUP_STAMP_PATH.read_text(encoding="utf-8").strip()
        except OSError:
            last = ""
    day_dir = BACKUP_DIR / stamp
    if last == stamp and day_dir.exists():
        return None
    day_dir.mkdir(parents=True, exist_ok=True)
    for item in DATA_DIR.iterdir():
        if not item.is_file():
            continue
        if item.suffix.lower() not in {".json", ".csv"}:
            continue
        shutil.copy2(item, day_dir / item.name)
    atomic_write_text(BACKUP_STAMP_PATH, stamp + "\n")
    return day_dir


def ensure_project_storage() -> None:
    """Cria data/, data/backups/ e os JSON padrão se ainda não existirem."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    _ensure_json_file(LEADS_DB_PATH, {})
    _ensure_json_file(LOGS_ENVIO_PATH, [])
    _ensure_json_file(OPT_OUT_PATH, [])
    _ensure_json_file(SCRIPTS_VENDA_PATH, DEFAULT_SCRIPTS_VENDA)
    _ensure_json_file(SAMPLE_LEADS_PATH, DEFAULT_SAMPLE_LEADS)
    _ensure_json_file(FILA_DISPARO_PATH, [])
    _ensure_json_file(COLETADOS_PATH, [])
    maybe_daily_backup()


def load_json(path: Path, default: Any) -> Any:
    ensure_project_storage()
    return _read_json(path, default)


def save_json(path: Path, payload: Any) -> None:
    ensure_project_storage()
    maybe_daily_backup()
    atomic_write_json(path, payload)


def digits_only(value: str) -> str:
    return re.sub(r"\D+", "", value or "")


def normalize_e164_br(raw: str | None) -> str | None:
    """Normaliza telefone brasileiro para E.164 com DDI +55."""
    if raw is None:
        return None
    digits = digits_only(str(raw))
    if not digits:
        return None
    if digits.startswith("55") and len(digits) in {12, 13}:
        national = digits[2:]
    elif len(digits) in {10, 11}:
        national = digits
    else:
        return None
    if len(national) not in {10, 11}:
        return None
    ddd = national[:2]
    if ddd[0] == "0":
        return None
    subscriber = national[2:]
    if len(subscriber) == 9 and subscriber[0] != "9":
        return None
    if len(subscriber) == 8 and subscriber[0] in {"0", "1"}:
        return None
    return f"+55{national}"


def _blacklist_phone(entry: Any) -> str | None:
    if isinstance(entry, str):
        return normalize_e164_br(entry) or entry.strip()
    if isinstance(entry, dict):
        for key in ("telefone_e164", "telefone", "phone", "whatsapp"):
            if entry.get(key):
                return normalize_e164_br(str(entry.get(key))) or str(entry.get(key)).strip()
    return None


def load_blacklist() -> list[Any]:
    data = load_json(OPT_OUT_PATH, [])
    return data if isinstance(data, list) else []


def blacklist_phones() -> set[str]:
    phones: set[str] = set()
    for entry in load_blacklist():
        phone = _blacklist_phone(entry)
        if phone:
            phones.add(phone)
    return phones


def is_blacklisted(phone: str | None) -> bool:
    if not phone:
        return False
    normalized = normalize_e164_br(phone) or phone
    return normalized in blacklist_phones()


def add_opt_out(phone: str, motivo: str = "SAIR", origem: str = "manual") -> bool:
    """Inclui telefone na blacklist. Nunca remove um SAIR já gravado."""
    ensure_project_storage()
    normalized = normalize_e164_br(phone)
    if not normalized:
        return False
    current = load_blacklist()
    existing = blacklist_phones()
    if normalized in existing:
        return False
    current.append(
        {
            "telefone_e164": normalized,
            "motivo": motivo or "SAIR",
            "origem": origem,
            "registrado_em": utc_now_iso(),
        }
    )
    save_json(OPT_OUT_PATH, current)
    db = load_leads_db()
    lead = db.get(normalized)
    if isinstance(lead, dict):
        lead["status"] = "opt_out"
        lead["chip"] = None
        lead["atualizado_em"] = utc_now_iso()
        db[normalized] = lead
        save_leads_db(db)
    return True


def load_leads_db() -> dict[str, Any]:
    data = load_json(LEADS_DB_PATH, {})
    return data if isinstance(data, dict) else {}


def save_leads_db(db: dict[str, Any]) -> None:
    """Grava leads_db.json sem reativar nem sobrescrever telefones em opt-out."""
    ensure_project_storage()
    blocked = blacklist_phones()
    current = _read_json(LEADS_DB_PATH, {})
    if not isinstance(current, dict):
        current = {}
    sanitized: dict[str, Any] = {}
    for phone, lead in db.items():
        key = normalize_e164_br(str(phone)) or str(phone)
        if key in blocked:
            previous = current.get(key)
            if isinstance(previous, dict):
                preserved = dict(previous)
                preserved["status"] = "opt_out"
                preserved["chip"] = None
                sanitized[key] = preserved
            elif isinstance(lead, dict):
                preserved = dict(lead)
                preserved["telefone_e164"] = key
                preserved["status"] = "opt_out"
                preserved["chip"] = None
                sanitized[key] = preserved
            continue
        sanitized[key] = lead
    for phone, lead in current.items():
        key = normalize_e164_br(str(phone)) or str(phone)
        if key in blocked and key not in sanitized:
            if isinstance(lead, dict):
                preserved = dict(lead)
                preserved["status"] = "opt_out"
                preserved["chip"] = None
                sanitized[key] = preserved
    save_json(LEADS_DB_PATH, sanitized)


def get_lead(phone: str) -> dict[str, Any] | None:
    key = normalize_e164_br(phone) or phone
    lead = load_leads_db().get(key)
    return lead if isinstance(lead, dict) else None


def upsert_lead(lead: dict[str, Any]) -> str | None:
    """Insere ou atualiza pelo telefone_e164. Recusa blacklist e não reativa SAIR."""
    ensure_project_storage()
    phone = normalize_e164_br(str(lead.get("telefone_e164") or lead.get("telefone") or ""))
    if not phone:
        return None
    if is_blacklisted(phone):
        return None
    db = load_leads_db()
    existing = db.get(phone)
    if isinstance(existing, dict) and existing.get("status") == "opt_out":
        return None
    now = utc_now_iso()
    merged = dict(existing) if isinstance(existing, dict) else {}
    merged.update(lead)
    merged["telefone_e164"] = phone
    merged.setdefault("status", "novo")
    merged.setdefault("chip", None)
    merged.setdefault("criado_em", now)
    merged["atualizado_em"] = now
    db[phone] = merged
    save_leads_db(db)
    return phone


def delete_lead(phone: str) -> bool:
    key = normalize_e164_br(phone) or phone
    if is_blacklisted(key):
        return False
    db = load_leads_db()
    if key not in db:
        return False
    del db[key]
    save_leads_db(db)
    return True


def list_leads() -> list[dict[str, Any]]:
    db = load_leads_db()
    leads = [lead for lead in db.values() if isinstance(lead, dict)]
    leads.sort(key=lambda item: str(item.get("telefone_e164") or ""))
    return leads


def append_log(event: dict[str, Any]) -> None:
    logs = load_json(LOGS_ENVIO_PATH, [])
    if not isinstance(logs, list):
        logs = []
    payload = dict(event)
    payload.setdefault("em", utc_now_iso())
    logs.append(payload)
    save_json(LOGS_ENVIO_PATH, logs)


def load_scripts_venda() -> dict[str, Any]:
    data = load_json(SCRIPTS_VENDA_PATH, DEFAULT_SCRIPTS_VENDA)
    return data if isinstance(data, dict) else dict(DEFAULT_SCRIPTS_VENDA)


def load_env_file() -> dict[str, str]:
    """Lê .env na raiz do projeto, sem dependência externa."""
    env_path = PROJECT_ROOT / ".env"
    values: dict[str, str] = {}
    if not env_path.exists():
        return values
    try:
        lines = env_path.read_text(encoding="utf-8").splitlines()
    except OSError:
        return values
    for line in lines:
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        key, value = stripped.split("=", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def env_get(name: str, default: str = "") -> str:
    file_values = load_env_file()
    if name in os.environ and os.environ[name] != "":
        return os.environ[name]
    if name in file_values and file_values[name] != "":
        return file_values[name]
    return default


def env_int(name: str, default: int) -> int:
    raw = env_get(name, str(default))
    try:
        return int(raw)
    except (TypeError, ValueError):
        return default
