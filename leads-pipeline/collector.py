"""Coleta contatos apenas de fontes públicas visíveis ou de arquivos opt-in locais.

Permitido: CSV/JSON locais, webhooks gravados em arquivo, páginas HTTP(S) públicas
sem login. Proibido: bypass de login, CAPTCHA, scraping privado agressivo.
Telefone/WhatsApp só entra se estiver visível no texto público.
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import ssl
from html.parser import HTMLParser
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, urlopen

from json_db import (
    COLETADOS_PATH,
    SAMPLE_LEADS_PATH,
    ensure_project_storage,
    env_get,
    load_json,
    save_json,
    utc_now_iso,
)

PROJECT_ROOT = Path(__file__).resolve().parent
DATA_DIR = PROJECT_ROOT / "data"
BACKUP_DIR = DATA_DIR / "backups"

KEYWORDS = (
    "Forex",
    "MT5",
    "mercado aberto",
    "XAUUSD",
    "EURUSD",
    "USTEC",
    "US30",
    "SMC",
    "FVG",
)

PHONE_RE = re.compile(
    r"(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?(?:9\s*)?\d{4}[-\s]?\d{4}"
)
WHATSAPP_HINT_RE = re.compile(
    r"(?:wa\.me/|api\.whatsapp\.com/send\?phone=|whatsapp[:\s]+)\+?\d{10,15}",
    re.IGNORECASE,
)
MAX_PUBLIC_BYTES = 1_500_000
USER_AGENT = "LeadsPipeline/1.0 (public-opt-in collector; no login)"


class _VisibleTextParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self._skip = 0
        self.chunks: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in {"script", "style", "noscript"}:
            self._skip += 1

    def handle_endtag(self, tag: str) -> None:
        if tag in {"script", "style", "noscript"} and self._skip:
            self._skip -= 1

    def handle_data(self, data: str) -> None:
        if self._skip:
            return
        text = data.strip()
        if text:
            self.chunks.append(text)


def extract_visible_text(html: str) -> str:
    parser = _VisibleTextParser()
    try:
        parser.feed(html)
        parser.close()
    except Exception:
        return re.sub(r"<[^>]+>", " ", html)
    return " ".join(parser.chunks)


def find_keywords(text: str) -> list[str]:
    found: list[str] = []
    lowered = (text or "").lower()
    for keyword in KEYWORDS:
        if keyword.lower() in lowered:
            found.append(keyword)
    return found


def extract_public_phones(text: str) -> list[str]:
    """Extrai telefones somente quando aparecem no texto visível."""
    visible = text or ""
    phones: list[str] = []
    for match in WHATSAPP_HINT_RE.findall(visible):
        phones.append(match)
    for match in PHONE_RE.findall(visible):
        phones.append(match)
    unique: list[str] = []
    seen: set[str] = set()
    for phone in phones:
        key = re.sub(r"\D+", "", phone)
        if len(key) < 10 or key in seen:
            continue
        seen.add(key)
        unique.append(phone.strip())
    return unique


def _record(
    *,
    nome: str,
    telefone: str,
    texto: str,
    fonte: str,
    origem: str,
    opt_in: bool,
    whatsapp: bool | None = None,
) -> dict[str, Any]:
    keywords = find_keywords(texto)
    whatsapp_visible = bool(whatsapp) or bool(WHATSAPP_HINT_RE.search(texto or ""))
    return {
        "nome": nome or "",
        "telefone": telefone,
        "whatsapp": whatsapp_visible,
        "opt_in": bool(opt_in),
        "fonte": fonte,
        "origem": origem,
        "texto_publico": texto or "",
        "keywords": keywords,
        "coletado_em": utc_now_iso(),
    }


def _as_records(payload: Any) -> list[dict[str, Any]]:
    if isinstance(payload, list):
        return [item for item in payload if isinstance(item, dict)]
    if isinstance(payload, dict):
        if isinstance(payload.get("leads"), list):
            return [item for item in payload["leads"] if isinstance(item, dict)]
        if isinstance(payload.get("data"), list):
            return [item for item in payload["data"] if isinstance(item, dict)]
        return [payload]
    return []


def collect_from_json_file(path: Path, fonte: str, opt_in_default: bool) -> list[dict[str, Any]]:
    ensure_project_storage()
    if not path.exists():
        return []
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return []
    collected: list[dict[str, Any]] = []
    for item in _as_records(payload):
        texto = str(
            item.get("texto_publico")
            or item.get("texto")
            or item.get("mensagem")
            or item.get("notes")
            or ""
        )
        telefone = str(
            item.get("telefone_e164")
            or item.get("telefone")
            or item.get("phone")
            or item.get("whatsapp_number")
            or ""
        )
        if not telefone:
            phones = extract_public_phones(texto)
            telefone = phones[0] if phones else ""
        if not telefone:
            continue
        collected.append(
            _record(
                nome=str(item.get("nome") or item.get("name") or ""),
                telefone=telefone,
                texto=texto,
                fonte=str(item.get("fonte") or fonte),
                origem=str(path),
                opt_in=bool(item.get("opt_in", opt_in_default)),
                whatsapp=item.get("whatsapp") if "whatsapp" in item else None,
            )
        )
    return collected


def collect_from_csv_file(path: Path) -> list[dict[str, Any]]:
    ensure_project_storage()
    if not path.exists():
        return []
    collected: list[dict[str, Any]] = []
    try:
        with open(path, "r", encoding="utf-8-sig", newline="") as handle:
            reader = csv.DictReader(handle)
            for row in reader:
                texto = str(
                    row.get("texto_publico")
                    or row.get("texto")
                    or row.get("mensagem")
                    or ""
                )
                telefone = str(
                    row.get("telefone_e164")
                    or row.get("telefone")
                    or row.get("phone")
                    or row.get("whatsapp")
                    or ""
                )
                if not telefone:
                    phones = extract_public_phones(" ".join(str(v) for v in row.values()))
                    telefone = phones[0] if phones else ""
                if not telefone:
                    continue
                opt_in_raw = str(row.get("opt_in") or "true").strip().lower()
                collected.append(
                    _record(
                        nome=str(row.get("nome") or row.get("name") or ""),
                        telefone=telefone,
                        texto=texto,
                        fonte=str(row.get("fonte") or "csv_opt_in"),
                        origem=str(path),
                        opt_in=opt_in_raw in {"1", "true", "sim", "yes", "y"},
                        whatsapp=str(row.get("whatsapp") or "").strip().lower()
                        in {"1", "true", "sim", "yes", "y"},
                    )
                )
    except OSError:
        return []
    return collected


def _is_public_http_url(url: str) -> bool:
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"}:
        return False
    if not parsed.netloc:
        return False
    host = parsed.hostname or ""
    if host in {"localhost", "127.0.0.1"}:
        return True
    return True


def fetch_public_url(url: str) -> str:
    """GET simples de página pública. Sem cookies de sessão, login ou CAPTCHA."""
    if not _is_public_http_url(url):
        raise ValueError(f"URL recusada (apenas http/https público): {url}")
    request = Request(url, headers={"User-Agent": USER_AGENT, "Accept": "text/html,application/json,text/plain"})
    context = ssl.create_default_context()
    with urlopen(request, timeout=20, context=context) as response:
        content_type = str(response.headers.get("Content-Type") or "")
        raw = response.read(MAX_PUBLIC_BYTES + 1)
    if len(raw) > MAX_PUBLIC_BYTES:
        raise ValueError("Página pública maior que o limite de leitura.")
    charset = "utf-8"
    if "charset=" in content_type:
        charset = content_type.split("charset=", 1)[1].split(";")[0].strip() or "utf-8"
    return raw.decode(charset, errors="replace")


def collect_from_public_url(url: str) -> list[dict[str, Any]]:
    ensure_project_storage()
    body = fetch_public_url(url)
    stripped = body.lstrip()
    if stripped.startswith("{") or stripped.startswith("["):
        try:
            payload = json.loads(body)
        except json.JSONDecodeError:
            payload = None
        if payload is not None:
            collected: list[dict[str, Any]] = []
            for item in _as_records(payload):
                texto = str(item.get("texto_publico") or item.get("texto") or json.dumps(item, ensure_ascii=False))
                telefone = str(item.get("telefone_e164") or item.get("telefone") or item.get("phone") or "")
                if not telefone:
                    phones = extract_public_phones(texto)
                    telefone = phones[0] if phones else ""
                if not telefone:
                    continue
                collected.append(
                    _record(
                        nome=str(item.get("nome") or item.get("name") or ""),
                        telefone=telefone,
                        texto=texto,
                        fonte="url_publica_json",
                        origem=url,
                        opt_in=bool(item.get("opt_in", False)),
                        whatsapp=item.get("whatsapp") if "whatsapp" in item else None,
                    )
                )
            return collected
    visible = extract_visible_text(body)
    keywords = find_keywords(visible)
    phones = extract_public_phones(visible)
    collected = []
    for phone in phones:
        collected.append(
            _record(
                nome="",
                telefone=phone,
                texto=visible[:2000],
                fonte="url_publica",
                origem=url,
                opt_in=False,
                whatsapp=bool(WHATSAPP_HINT_RE.search(visible)),
            )
        )
        collected[-1]["keywords"] = keywords
    return collected


def _split_paths(raw: str) -> list[Path]:
    paths: list[Path] = []
    for part in (raw or "").split(","):
        item = part.strip()
        if not item:
            continue
        path = Path(item)
        if not path.is_absolute():
            candidate = (PROJECT_ROOT / path).resolve()
            path = candidate
        paths.append(path)
    return paths


def collect(
    *,
    seed: bool = False,
    json_paths: list[Path] | None = None,
    csv_paths: list[Path] | None = None,
    urls: list[str] | None = None,
    include_webhook_drop: bool = True,
) -> list[dict[str, Any]]:
    ensure_project_storage()
    collected: list[dict[str, Any]] = []

    if seed:
        collected.extend(collect_from_json_file(SAMPLE_LEADS_PATH, "sample_opt_in", True))

    for path in json_paths or []:
        collected.extend(collect_from_json_file(path, "json_opt_in", True))
    for path in csv_paths or []:
        collected.extend(collect_from_csv_file(path))

    env_json = _split_paths(env_get("COLLECTOR_JSON", ""))
    env_csv = _split_paths(env_get("COLLECTOR_CSV", ""))
    for path in env_json:
        collected.extend(collect_from_json_file(path, "json_opt_in", True))
    for path in env_csv:
        collected.extend(collect_from_csv_file(path))

    if include_webhook_drop:
        webhook_path = DATA_DIR / "webhook_leads.json"
        if webhook_path.exists():
            collected.extend(collect_from_json_file(webhook_path, "webhook_opt_in", True))

    url_list = list(urls or [])
    env_urls = [item.strip() for item in env_get("COLLECTOR_URLS", "").split(",") if item.strip()]
    url_list.extend(env_urls)
    errors: list[str] = []
    for url in url_list:
        try:
            collected.extend(collect_from_public_url(url))
        except (HTTPError, URLError, TimeoutError, ValueError, OSError) as exc:
            errors.append(f"{url}: {exc}")

    save_json(COLETADOS_PATH, collected)
    if errors:
        error_path = DATA_DIR / "collector_errors.json"
        save_json(error_path, errors)
    return collected


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Coleta leads de fontes públicas ou opt-in.")
    parser.add_argument("--seed", action="store_true", help="Lê data/sample_leads.json")
    parser.add_argument("--json", action="append", default=[], help="Arquivo JSON local (opt-in)")
    parser.add_argument("--csv", action="append", default=[], help="Arquivo CSV local (opt-in)")
    parser.add_argument("--url", action="append", default=[], help="URL pública http(s)")
    return parser


def main() -> int:
    ensure_project_storage()
    args = build_parser().parse_args()
    json_paths = [Path(item) if Path(item).is_absolute() else (PROJECT_ROOT / item) for item in args.json]
    csv_paths = [Path(item) if Path(item).is_absolute() else (PROJECT_ROOT / item) for item in args.csv]
    records = collect(seed=args.seed, json_paths=json_paths, csv_paths=csv_paths, urls=args.url)
    print(f"Coletados: {len(records)} registro(s) -> {COLETADOS_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
