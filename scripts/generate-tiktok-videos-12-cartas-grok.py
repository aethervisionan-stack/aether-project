#!/usr/bin/env python3
"""
Monta os 12 vídeos místicos (1 por arquétipo) — carta + VO + BGM com ducking.

Regras de produto (pré-desbloqueio):
  - Nunca nomeia o arquétipo em falado, legenda, título/descrição de preview
  - Framing: "essa carta"
  - CTA falado + legenda termina EXATAMENTE com:
    "Descubra se você tira essa carta no quiz link da bio"

VO:
  - --tts altair → Cursor AiService.TextToSpeech (voice_id=altair, pt-BR)
  - senão usa drop em --vo-dir (slug.mp3 / .wav)
  - sem VO → marca WAITING_ON_GROK_AUDIO e renderiza só se --allow-music-only

Saída: editados/ (não toca editado/ originais).

Uso:
  python scripts/generate-tiktok-videos-12-cartas-grok.py --tts altair
  python scripts/generate-tiktok-videos-12-cartas-grok.py --only 01,12
  python scripts/generate-tiktok-videos-12-cartas-grok.py --vo-dir "…/editados/videos-12-cartas-grok/vo"
  python scripts/generate-tiktok-videos-12-cartas-grok.py --write-spec
  python scripts/generate-tiktok-videos-12-cartas-grok.py --dry-run
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent

_PIPE_PATH = SCRIPT_DIR / "generate-tiktok-archetype-videos.py"
_spec = importlib.util.spec_from_file_location("tiktok_pipe", _PIPE_PATH)
if _spec is None or _spec.loader is None:
    raise SystemExit(f"Não carreguei {_PIPE_PATH}")
pipe = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pipe)

_POS5_PATH = SCRIPT_DIR / "generate-tiktok-positivos-5.py"
_p5spec = importlib.util.spec_from_file_location("positivos5", _POS5_PATH)
if _p5spec is None or _p5spec.loader is None:
    raise SystemExit(f"Não carreguei {_POS5_PATH}")
p5 = importlib.util.module_from_spec(_p5spec)
_p5spec.loader.exec_module(p5)

_ALT_PATH = SCRIPT_DIR / "cursor_altair_tts.py"
_aspec = importlib.util.spec_from_file_location("cursor_altair_tts", _ALT_PATH)
if _aspec is None or _aspec.loader is None:
    raise SystemExit(f"Não carreguei {_ALT_PATH}")
altair = importlib.util.module_from_spec(_aspec)
_aspec.loader.exec_module(altair)

CARDS_DIR = REPO_ROOT / "public" / "images" / "archetypes"
AUDIO_PATH = REPO_ROOT / "public" / "audio" / "dark-and-darker-lobby.mp3"
SPEC_MD = REPO_ROOT / "VIDEOS_12_CARTAS_GROK.md"

DESKTOP_QUIZ = Path(r"C:\Users\Next\Desktop\projeto quiz medieval")
DEFAULT_OUT_DIR = DESKTOP_QUIZ / "editados" / "videos-12-cartas-grok"
DEFAULT_VO_DIR = DEFAULT_OUT_DIR / "vo"
TEMP_ROOT = Path(r"D:\tiktok-temp\videos-12-cartas-grok")

CTA_EXACT = "Descubra se você tira essa carta no quiz link da bio"
CTA_SCREEN = "Descubra se você tira\nessa carta no quiz\nlink da bio"

WIDTH = pipe.WIDTH
HEIGHT = pipe.HEIGHT
FPS = pipe.FPS
VOICE_VOLUME = 1.05
MUSIC_VOLUME_WITH_VOICE = 0.10
MUSIC_VOLUME_NO_VOICE = 0.14
FADE_OUT_SEC = 1.6
LEAD_IN_SEC = 0.28
TAIL_HOLD_SEC = 0.70
CAPTION_FONT = 54
CTA_FONT = 50
OUTLINE = 3.0
SHADOW = 3.2
TOP_MARGIN_V = 160
MARGIN_LR = 88

GROK_LOCUTION = (
    "Tom místico íntimo, pt-BR, voz Altair/Grok. Ritmo pausado, sem pressa de anúncio. "
    "Nunca diga o nome do arquétipo (Inocente, Herói, Governante, etc.). "
    "Fale como quem revela 'essa carta' — segunda pessoa, proximidade. "
    "Termine a locução exatamente com a CTA: "
    f"«{CTA_EXACT}». Sem acrescentar palavras depois."
)


@dataclass(frozen=True)
class Video12Spec:
    index: int
    slug: str
    # Internal production mapping ONLY — never spoken / captioned / preview
    archetype_id: str
    archetype_label_internal: str
    card_file: str
    carta_id: str
    carta_range: str
    titulo_medieval: str
    situacao_label: str
    speech_body: str
    caption_lines: tuple[str, ...]
    preview_title: str
    preview_description: str

    @property
    def spoken_full(self) -> str:
        body = self.speech_body.strip()
        if not body.endswith((".", "!", "?")):
            body = body + "."
        return f"{body} {CTA_EXACT}"

    @property
    def out_name(self) -> str:
        return f"{self.index:02d}-{self.slug}-essa-carta.mp4"

    @property
    def label(self) -> str:
        return f"{self.index:02d}-{self.slug}"


# Representante temático por fala (cartas36) — asset visual = jpg do arquétipo.
SPECS: list[Video12Spec] = [
    Video12Spec(
        index=1,
        slug="inocente",
        archetype_id="inocente",
        archetype_label_internal="O Inocente",
        card_file="inocente.jpg",
        carta_id="02",
        carta_range="01–03",
        titulo_medieval="O Erguer Depois da Queda",
        situacao_label="Depois de uma queda feia",
        speech_body=(
            "Mesmo depois de ver muita coisa dar errado, existe uma parte sua que se "
            "recusa a endurecer por dentro. Você ainda confia na intenção limpa, "
            "enxerga saída onde os outros já desistiram e guarda uma força silenciosa "
            "para recomeçar sem carregar veneno no peito."
        ),
        caption_lines=(
            "Mesmo depois de ver muita coisa dar errado,",
            "existe uma parte sua que se recusa a endurecer por dentro.",
            "Você ainda confia na intenção limpa,",
            "enxerga saída onde os outros já desistiram",
            "e guarda uma força silenciosa para recomeçar",
            "sem carregar veneno no peito.",
        ),
        preview_title="Essa carta ainda acredita — e você também?",
        preview_description=(
            "Tem uma força quieta que recusa endurecer. "
            "Descubra se você tira essa carta no quiz — link da bio."
        ),
    ),
    Video12Spec(
        index=2,
        slug="cara-comum",
        archetype_id="pessoa_comum",
        archetype_label_internal="O Cara Comum / Órfão",
        card_file="pessoa_comum.jpg",
        carta_id="04",
        carta_range="04–06",
        titulo_medieval="A Frase Óbvia que Desinfla o Ego",
        situacao_label="Quando alguém chega se achando demais",
        speech_body=(
            "Você não se impressiona com máscaras, títulos ou gente que fala bonito "
            "para parecer maior. Seu dom está em ler as pessoas pelo que elas realmente "
            "são, falar a verdade simples que ninguém tem coragem de dizer e criar "
            "laço real onde tudo parecia frio."
        ),
        caption_lines=(
            "Você não se impressiona com máscaras,",
            "títulos ou gente que fala bonito para parecer maior.",
            "Seu dom está em ler as pessoas pelo que elas realmente são,",
            "falar a verdade simples que ninguém tem coragem de dizer",
            "e criar laço real onde tudo parecia frio.",
        ),
        preview_title="Essa carta lê gente de verdade",
        preview_description=(
            "Sem máscara, sem teatro. A verdade simples que cria laço. "
            "Descubra se você tira essa carta no quiz — link da bio."
        ),
    ),
    Video12Spec(
        index=3,
        slug="heroi",
        archetype_id="heroi",
        archetype_label_internal="O Herói",
        card_file="heroi.jpg",
        carta_id="07",
        carta_range="07–09",
        titulo_medieval="O Passo à Frente na Bronca",
        situacao_label="Quando todo mundo trava diante do problema",
        speech_body=(
            "Quando o destino aperta e todo mundo recua procurando desculpa, algo "
            "antigo acorda dentro de você e te empurra para a linha de frente. Você "
            "não nasceu para assistir de longe: quanto maior o peso da prova, mais "
            "firme fica o seu passo."
        ),
        caption_lines=(
            "Quando o destino aperta",
            "e todo mundo recua procurando desculpa,",
            "algo antigo acorda dentro de você",
            "e te empurra para a linha de frente.",
            "Você não nasceu para assistir de longe:",
            "quanto maior o peso da prova,",
            "mais firme fica o seu passo.",
        ),
        preview_title="Essa carta não assiste de longe",
        preview_description=(
            "Quando aperta, o passo fica mais firme. "
            "Descubra se você tira essa carta no quiz — link da bio."
        ),
    ),
    Video12Spec(
        index=4,
        slug="cuidador",
        archetype_id="cuidador",
        archetype_label_internal="O Cuidador",
        card_file="cuidador.jpg",
        carta_id="10",
        carta_range="10–12",
        titulo_medieval="Quem Chega Perto sem Sermão",
        situacao_label="Quando alguém desaba de cansaço",
        speech_body=(
            "Você sente o peso invisível que os outros carregam mesmo quando ninguém "
            "abre a boca. Sua presença funciona como abrigo em tempo de tempestade — "
            "você sustenta, protege e segura a barra de quem está por perto, muitas "
            "vezes esquecendo de olhar para si."
        ),
        caption_lines=(
            "Você sente o peso invisível que os outros carregam",
            "mesmo quando ninguém abre a boca.",
            "Sua presença funciona como abrigo em tempo de tempestade —",
            "você sustenta, protege e segura a barra",
            "de quem está por perto,",
            "muitas vezes esquecendo de olhar para si.",
        ),
        preview_title="Essa carta vira abrigo na tempestade",
        preview_description=(
            "Quem segura a barra — e esquece de si. "
            "Descubra se você tira essa carta no quiz — link da bio."
        ),
    ),
    Video12Spec(
        index=5,
        slug="explorador",
        archetype_id="explorador",
        archetype_label_internal="O Explorador",
        card_file="explorador.jpg",
        carta_id="13",
        carta_range="13–15",
        titulo_medieval="A Porta que Ninguém Via",
        situacao_label="Quando o ambiente fica fechado e repetitivo",
        speech_body=(
            "Nenhuma prisão disfarçada de rotina consegue segurar você por muito tempo. "
            "Existe uma inquietação dentro do seu caminho que te chama sempre para além "
            "do muro — quando o lugar fica pequeno demais para a sua alma, você sente "
            "antes de todo mundo que é hora de partir."
        ),
        caption_lines=(
            "Nenhuma prisão disfarçada de rotina",
            "consegue segurar você por muito tempo.",
            "Existe uma inquietação dentro do seu caminho",
            "que te chama sempre para além do muro —",
            "quando o lugar fica pequeno demais para a sua alma,",
            "você sente antes de todo mundo que é hora de partir.",
        ),
        preview_title="Essa carta sente quando é hora de partir",
        preview_description=(
            "Rotina não prende alma inquieta. "
            "Descubra se você tira essa carta no quiz — link da bio."
        ),
    ),
    Video12Spec(
        index=6,
        slug="rebelde",
        archetype_id="rebelde",
        archetype_label_internal="O Rebelde",
        card_file="rebelde.jpg",
        carta_id="16",
        carta_range="16–18",
        titulo_medieval="Quem Questiona a Trava de Frente",
        situacao_label="Quando uma regra absurda trava todo mundo",
        speech_body=(
            "Você enxerga as correntes invisíveis que os outros aceitam como normais. "
            "Enquanto a maioria abaixa a cabeça para manter a paz falsa, sua natureza "
            "não deixa você engolir o que é injusto — você veio para quebrar o que já "
            "morreu por dentro."
        ),
        caption_lines=(
            "Você enxerga as correntes invisíveis",
            "que os outros aceitam como normais.",
            "Enquanto a maioria abaixa a cabeça para manter a paz falsa,",
            "sua natureza não deixa você engolir o que é injusto —",
            "você veio para quebrar o que já morreu por dentro.",
        ),
        preview_title="Essa carta quebra o que já morreu por dentro",
        preview_description=(
            "Correntes invisíveis não passam por você. "
            "Descubra se você tira essa carta no quiz — link da bio."
        ),
    ),
    Video12Spec(
        index=7,
        slug="amante",
        archetype_id="amante",
        archetype_label_internal="O Amante",
        card_file="amante.jpg",
        carta_id="19",
        carta_range="19–21",
        titulo_medieval="Quem Coloca Alma na Sala Fria",
        situacao_label="Num clima frio, mecânico ou distante",
        speech_body=(
            "Você não sabe atravessar a vida no raso: tudo o que toca você de verdade "
            "deixa marca funda. Sua força está na entrega inteira, na sensibilidade que "
            "capta o que ninguém vê e na capacidade de dar alma ao que parecia frio e "
            "sem vida."
        ),
        caption_lines=(
            "Você não sabe atravessar a vida no raso:",
            "tudo o que toca você de verdade deixa marca funda.",
            "Sua força está na entrega inteira,",
            "na sensibilidade que capta o que ninguém vê",
            "e na capacidade de dar alma",
            "ao que parecia frio e sem vida.",
        ),
        preview_title="Essa carta não vive no raso",
        preview_description=(
            "Entrega inteira. Marca funda. Alma onde estava frio. "
            "Descubra se você tira essa carta no quiz — link da bio."
        ),
    ),
    Video12Spec(
        index=8,
        slug="criador",
        archetype_id="criador",
        archetype_label_internal="O Criador",
        card_file="criador.jpg",
        carta_id="22",
        carta_range="22–24",
        titulo_medieval="A Ideia Tirada do Zero",
        situacao_label="Diante de uma folha em branco ou falta de ideia",
        speech_body=(
            "Dentro da sua mente nada fica parado por muito tempo: você enxerga formas, "
            "caminhos e obras onde os outros só veem vazio. Seu chamado não é repetir o "
            "que já existe, mas tirar do invisível algo que carregue a sua própria marca."
        ),
        caption_lines=(
            "Dentro da sua mente nada fica parado por muito tempo:",
            "você enxerga formas, caminhos e obras",
            "onde os outros só veem vazio.",
            "Seu chamado não é repetir o que já existe,",
            "mas tirar do invisível algo",
            "que carregue a sua própria marca.",
        ),
        preview_title="Essa carta tira do invisível a sua marca",
        preview_description=(
            "Onde outros veem vazio, você vê forma. "
            "Descubra se você tira essa carta no quiz — link da bio."
        ),
    ),
    Video12Spec(
        index=9,
        slug="bobo-da-corte",
        archetype_id="bobo_da_corte",
        archetype_label_internal="O Bobo da Corte",
        card_file="bobo_da_corte.jpg",
        carta_id="25",
        carta_range="25–27",
        titulo_medieval="A Sacada que Quebra o Gelo",
        situacao_label="Num clima pesado de tensão e cara feia",
        speech_body=(
            "Você desarma os momentos mais pesados com uma palavra certa e enxerga o "
            "teatro escondido por trás de quem se leva sério demais. Quem olha de fora "
            "acha que é só leveza, mas por trás do seu olhar existe uma lucidez rápida "
            "que lê a sala inteira."
        ),
        caption_lines=(
            "Você desarma os momentos mais pesados com uma palavra certa",
            "e enxerga o teatro escondido",
            "por trás de quem se leva sério demais.",
            "Quem olha de fora acha que é só leveza,",
            "mas por trás do seu olhar existe uma lucidez rápida",
            "que lê a sala inteira.",
        ),
        preview_title="Essa carta lê a sala inteira",
        preview_description=(
            "Leveza na superfície. Lucidez por baixo. "
            "Descubra se você tira essa carta no quiz — link da bio."
        ),
    ),
    Video12Spec(
        index=10,
        slug="sabio",
        archetype_id="sabio",
        archetype_label_internal="O Sábio",
        card_file="sabio.jpg",
        carta_id="28",
        carta_range="28–30",
        titulo_medieval="Quem Junta os Fatos com Calma",
        situacao_label="No meio de achismo e confusão geral",
        speech_body=(
            "Enquanto o mundo corre no barulho e reage no impulso, você dá um passo "
            "atrás e enxerga o fio oculto que liga cada acontecimento. Sua força mora "
            "no silêncio que observa, entende o padrão antes dos outros e revela o que "
            "estava escondido à vista de todos."
        ),
        caption_lines=(
            "Enquanto o mundo corre no barulho e reage no impulso,",
            "você dá um passo atrás",
            "e enxerga o fio oculto que liga cada acontecimento.",
            "Sua força mora no silêncio que observa,",
            "entende o padrão antes dos outros",
            "e revela o que estava escondido à vista de todos.",
        ),
        preview_title="Essa carta enxerga o fio oculto",
        preview_description=(
            "Um passo atrás. O padrão aparece. "
            "Descubra se você tira essa carta no quiz — link da bio."
        ),
    ),
    Video12Spec(
        index=11,
        slug="mago",
        archetype_id="mago",
        archetype_label_internal="O Mago",
        card_file="mago.jpg",
        carta_id="31",
        carta_range="31–33",
        titulo_medieval="A Brecha que Vira o Rumo",
        situacao_label="Quando o jogo parece virado contra todo mundo",
        speech_body=(
            "Onde os outros enxergam fim de linha, você percebe a brecha exata para "
            "virar o jogo. Você tem o olhar de quem lê o momento certo, junta peças que "
            "pareciam perdidas e transforma cenários travados em um novo começo."
        ),
        caption_lines=(
            "Onde os outros enxergam fim de linha,",
            "você percebe a brecha exata para virar o jogo.",
            "Você tem o olhar de quem lê o momento certo,",
            "junta peças que pareciam perdidas",
            "e transforma cenários travados em um novo começo.",
        ),
        preview_title="Essa carta acha a brecha que vira o jogo",
        preview_description=(
            "Fim de linha? Tem brecha. "
            "Descubra se você tira essa carta no quiz — link da bio."
        ),
    ),
    Video12Spec(
        index=12,
        slug="governante",
        archetype_id="governante",
        archetype_label_internal="O Governante",
        card_file="governante.jpg",
        carta_id="34",
        carta_range="34–36",
        titulo_medieval="Quem Assume o Leme e Ordena",
        situacao_label="Num ambiente bagunçado e sem comando",
        speech_body=(
            "Quando o caos se espalha e ninguém sabe para onde ir, a ordem naturalmente "
            "procura as suas mãos. Você carrega o pulso firme de quem assume o leme, "
            "coloca cada peça no lugar e sustenta o peso da própria palavra até o fim."
        ),
        caption_lines=(
            "Quando o caos se espalha e ninguém sabe para onde ir,",
            "a ordem naturalmente procura as suas mãos.",
            "Você carrega o pulso firme de quem assume o leme,",
            "coloca cada peça no lugar",
            "e sustenta o peso da própria palavra até o fim.",
        ),
        preview_title="Essa carta assume o leme no caos",
        preview_description=(
            "Ordem procura suas mãos. Palavra até o fim. "
            "Descubra se você tira essa carta no quiz — link da bio."
        ),
    ),
]


FORBIDDEN_NAME_RE = re.compile(
    r"\b("
    r"inocente|her[oó]i|cuidador|explorador|rebelde|amante|criador|"
    r"bobo(?:\s+da\s+corte)?|[oó]rf[aã]o|cara\s+comum|pessoa\s+comum|"
    r"s[aá]bio|mago|governante|arqu[eé]tipo"
    r")\b",
    re.IGNORECASE,
)


def assert_no_archetype_leak(spec: Video12Spec) -> None:
    fields = [
        ("spoken", spec.spoken_full),
        ("captions", " ".join(spec.caption_lines) + " " + CTA_EXACT),
        ("preview_title", spec.preview_title),
        ("preview_description", spec.preview_description),
    ]
    for label, text in fields:
        if FORBIDDEN_NAME_RE.search(text):
            raise SystemExit(
                f"Vazamento de nome de arquétipo em {spec.label}/{label}: {text[:120]}"
            )
        if "você você" in text.lower():
            raise SystemExit(f"Typo 'você você' em {spec.label}/{label}")
    if not spec.spoken_full.rstrip().endswith(CTA_EXACT):
        raise SystemExit(f"CTA final incorreta em {spec.label}")


def proportional_segments(
    lines: tuple[str, ...],
    *,
    voice_start: float,
    voice_end: float,
) -> list[tuple[float, float, str]]:
    weights = [max(len(x.strip()), 8) for x in lines]
    total_w = sum(weights) or 1
    span = max(voice_end - voice_start, 0.5)
    segs: list[tuple[float, float, str]] = []
    t = voice_start
    for i, (line, w) in enumerate(zip(lines, weights)):
        dur = span * (w / total_w)
        # micro gap between clauses
        end = t + max(1.05, dur)
        if i == len(lines) - 1:
            end = voice_end
        segs.append((t, min(end, voice_end), line))
        t = end
    return segs


def write_mystic_ass(
    path: Path,
    *,
    spec: Video12Spec,
    body_segments: list[tuple[float, float, str]],
    cta_start: float,
    duration: float,
    text_rgb: tuple[int, int, int],
    accent_rgb: tuple[int, int, int],
    font: str,
) -> None:
    stroke = pipe.rgb_to_ass((10, 8, 6), alpha=0)
    shadow = pipe.rgb_to_ass((0, 0, 0), alpha=0x60)
    hook_fill = pipe.lighten_for_text(text_rgb, min_v=0.93)
    cta_fill = pipe.lighten_for_text(accent_rgb, min_v=0.90)
    if pipe.contrast_ratio(cta_fill, (18, 16, 14)) < 3.0:
        cta_fill = pipe.lighten_for_text(accent_rgb, min_v=0.95)

    stroke_tag = pipe.ass_color_no_alpha((10, 8, 6))
    shadow_tag = pipe.ass_color_no_alpha((0, 0, 0))
    tags = (
        f"{{\\bord{OUTLINE}\\shad{SHADOW}"
        f"\\3c{stroke_tag}\\4c{shadow_tag}}}"
    )
    header = f"""[Script Info]
Title: essa-carta-{spec.slug}
ScriptType: v4.00+
WrapStyle: 0
ScaledBorderAndShadow: yes
PlayResX: {WIDTH}
PlayResY: {HEIGHT}
YCbCr Matrix: TV.709

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Body,{font},{CAPTION_FONT},{pipe.rgb_to_ass(hook_fill)},{pipe.rgb_to_ass(accent_rgb)},{stroke},{shadow},0,0,0,0,100,100,0.55,0,1,{OUTLINE},{SHADOW},8,{MARGIN_LR},{MARGIN_LR},{TOP_MARGIN_V},1
Style: CTA,{font},{CTA_FONT},{pipe.rgb_to_ass(cta_fill)},{pipe.rgb_to_ass(accent_rgb)},{stroke},{shadow},0,0,0,0,100,100,0.7,0,1,{OUTLINE},{SHADOW},8,{MARGIN_LR},{MARGIN_LR},{TOP_MARGIN_V},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    events: list[str] = []
    for start, end, text in body_segments:
        body = p5.ass_escape(text)
        events.append(
            f"Dialogue: 0,{pipe.ass_timestamp(start)},{pipe.ass_timestamp(end)},"
            f"Body,,0,0,0,,{tags}{body}"
        )
    cta_text = p5.ass_escape(CTA_SCREEN)
    events.append(
        f"Dialogue: 0,{pipe.ass_timestamp(cta_start)},{pipe.ass_timestamp(duration)},"
        f"CTA,,0,0,0,,{tags}{cta_text}"
    )
    path.write_text(header + "\n".join(events) + "\n", encoding="utf-8")


def find_voice_drop(vo_dir: Path, spec: Video12Spec) -> Path | None:
    stems = [
        spec.label,
        f"{spec.index:02d}-{spec.slug}",
        spec.slug,
        f"{spec.carta_id}-{spec.slug}",
    ]
    for stem in stems:
        for ext in (".mp3", ".wav", ".m4a"):
            p = vo_dir / f"{stem}{ext}"
            if p.is_file() and p.stat().st_size > 1000:
                return p
    return None


def synthesize_voice(spec: Video12Spec, vo_path: Path) -> Path:
    print(f"  TTS Altair ← {len(spec.spoken_full)} chars")
    return altair.synthesize_altair(
        spec.spoken_full,
        vo_path,
        language="pt-BR",
        voice_id="altair",
    )


def estimate_cta_start(spoken: str, voice_start: float, voice_end: float) -> float:
    # CTA is the exact trailing phrase — allocate by character weight
    body = spoken[: -len(CTA_EXACT)].rstrip()
    total = max(len(body) + len(CTA_EXACT), 1)
    span = max(voice_end - voice_start, 0.5)
    return voice_start + span * (len(body) / total)


def render_one(
    *,
    spec: Video12Spec,
    voice_path: Path | None,
    out_path: Path,
    work_root: Path,
) -> Path:
    card = CARDS_DIR / spec.card_file
    if not card.is_file():
        raise SystemExit(f"Carta não encontrada: {card}")
    if not AUDIO_PATH.is_file():
        raise SystemExit(f"Trilha não encontrada: {AUDIO_PATH}")

    ffmpeg = pipe.find_ffmpeg()
    ffprobe = pipe.find_ffprobe()
    palette = pipe.extract_palette(card)

    if voice_path is not None:
        voice_dur = pipe.probe_duration(ffprobe, voice_path)
        duration = voice_dur + LEAD_IN_SEC + TAIL_HOLD_SEC
        voice_start = LEAD_IN_SEC
        voice_end = LEAD_IN_SEC + voice_dur
        cta_start = estimate_cta_start(spec.spoken_full, voice_start, voice_end)
        body_end = max(voice_start + 0.8, cta_start - 0.05)
        body_segments = proportional_segments(
            spec.caption_lines,
            voice_start=voice_start,
            voice_end=body_end,
        )
        music_vol = MUSIC_VOLUME_WITH_VOICE
    else:
        # music-only preview (WAITING audio) — estimated timeline
        body_segments, est = pipe.build_timeline_estimated(list(spec.caption_lines))
        cta_dur = max(2.8, len(CTA_EXACT) / 13.0)
        duration = est + cta_dur + 0.4
        cta_start = est
        music_vol = MUSIC_VOLUME_NO_VOICE

    work = work_root / spec.label
    work.mkdir(parents=True, exist_ok=True)
    font_name, fonts_dir = p5.pick_positivo_font(work_root=work_root)
    ass_path = work / f"{spec.label}.ass"
    write_mystic_ass(
        ass_path,
        spec=spec,
        body_segments=body_segments,
        cta_start=cta_start,
        duration=duration,
        text_rgb=palette["text"],
        accent_rgb=palette["accent"],
        font=font_name,
    )

    # sidecar timings
    timings = {
        "slug": spec.label,
        "carta_id": spec.carta_id,
        "duration": round(duration, 4),
        "cta_exact": CTA_EXACT,
        "has_voice": voice_path is not None,
        "segments": [
            {"start": round(s, 4), "end": round(e, 4), "text": t}
            for s, e, t in body_segments
        ]
        + [
            {
                "start": round(cta_start, 4),
                "end": round(duration, 4),
                "text": CTA_EXACT,
            }
        ],
    }
    (out_path.parent / ".caption-timings").mkdir(parents=True, exist_ok=True)
    (out_path.parent / ".caption-timings" / f"{spec.label}.json").write_text(
        json.dumps(timings, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    frames = max(int(round(duration * FPS)), FPS)
    zoom_end = 1.11
    zoom_expr = f"1+({zoom_end}-1)*on/{max(frames - 1, 1)}"
    fade_start = max(0.0, duration - FADE_OUT_SEC)
    ass_escaped = str(ass_path.resolve()).replace("\\", "/").replace(":", "\\:")
    if fonts_dir is not None:
        fonts_escaped = str(fonts_dir.resolve()).replace("\\", "/").replace(":", "\\:")
        ass_filter = f"ass='{ass_escaped}':fontsdir='{fonts_escaped}'"
    else:
        ass_filter = f"ass='{ass_escaped}'"
    vf = (
        f"scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase,"
        f"crop={WIDTH}:{HEIGHT},"
        f"scale=8000:-1,"
        f"zoompan=z='{zoom_expr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
        f":d={frames}:s={WIDTH}x{HEIGHT}:fps={FPS},"
        + ass_filter
    )

    out_path.parent.mkdir(parents=True, exist_ok=True)
    if voice_path is not None:
        # delay VO by LEAD_IN_SEC via adelay (ms)
        delay_ms = int(round(LEAD_IN_SEC * 1000))
        af = (
            f"[1:a]volume={VOICE_VOLUME},"
            f"aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,"
            f"adelay={delay_ms}|{delay_ms},"
            f"apad=whole_dur={duration:.3f},atrim=0:{duration:.3f},asetpts=PTS-STARTPTS,"
            f"asplit=2[voice][sc];"
            f"[2:a]volume={music_vol},"
            f"afade=t=out:st={fade_start:.3f}:d={FADE_OUT_SEC},"
            f"aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,"
            f"atrim=0:{duration:.3f},asetpts=PTS-STARTPTS[music];"
            f"[music][sc]sidechaincompress="
            f"threshold=0.02:ratio=6:attack=40:release=350:makeup=1:mix=0.85[ducked];"
            f"[voice][ducked]amix=inputs=2:duration=first:dropout_transition=0:"
            f"normalize=0[aout]"
        )
        cmd = [
            ffmpeg,
            "-y",
            "-loop",
            "1",
            "-i",
            str(card),
            "-i",
            str(voice_path),
            "-i",
            str(AUDIO_PATH),
            "-vf",
            vf,
            "-filter_complex",
            af,
            "-map",
            "0:v",
            "-map",
            "[aout]",
            "-t",
            f"{duration:.3f}",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-preset",
            "medium",
            "-crf",
            "19",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-ar",
            "48000",
            "-movflags",
            "+faststart",
            str(out_path),
        ]
    else:
        cmd = [
            ffmpeg,
            "-y",
            "-loop",
            "1",
            "-i",
            str(card),
            "-i",
            str(AUDIO_PATH),
            "-vf",
            vf,
            "-af",
            f"volume={music_vol},afade=t=out:st={fade_start:.3f}:d={FADE_OUT_SEC}",
            "-t",
            f"{duration:.3f}",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-preset",
            "medium",
            "-crf",
            "19",
            "-c:a",
            "aac",
            "-b:a",
            "160k",
            "-movflags",
            "+faststart",
            str(out_path),
        ]

    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        sys.stderr.write(proc.stderr[-4000:] if proc.stderr else "ffmpeg failed\n")
        raise SystemExit(f"ffmpeg exit {proc.returncode} em {spec.label}")
    if not out_path.is_file() or out_path.stat().st_size < 10_000:
        raise SystemExit(f"Saída inválida: {out_path}")
    real = pipe.probe_duration(ffprobe, out_path)
    print(f"  OK {out_path.name}  {out_path.stat().st_size / 1e6:.2f} MB  {real:.2f}s")
    return out_path


def write_spec_md(path: Path) -> None:
    lines: list[str] = []
    lines.append("# VIDEOS_12_CARTAS_GROK — Pacote de produção (12 vídeos)")
    lines.append("")
    lines.append(
        "**Escopo:** exatamente **12** vídeos (1 carta representante por arquétipo). "
        "Não expandir para 36."
    )
    lines.append(
        "**Produto:** quiz medieval — pré-desbloqueio **nunca** nomeia o arquétipo "
        "em falado, legenda, título ou descrição de preview. Framing: **essa carta**."
    )
    lines.append(
        "**CTA obrigatória (falado + legenda, final exato):** "
        f"`{CTA_EXACT}`"
    )
    lines.append(
        "**Typo corrigido (Criador):** `Descubra se você você tira` → "
        "`Descubra se você tira...`"
    )
    lines.append(
        "**Não altera** InfinitePay / lock de resultado / segurança de desbloqueio."
    )
    lines.append("")
    lines.append("## Pipeline")
    lines.append("")
    lines.append("| Item | Path |")
    lines.append("|---|---|")
    lines.append(
        "| Spec | `VIDEOS_12_CARTAS_GROK.md` (este arquivo) |"
    )
    lines.append(
        "| Assembly | `scripts/generate-tiktok-videos-12-cartas-grok.py` |"
    )
    lines.append("| Altair TTS | `scripts/cursor_altair_tts.py` |")
    lines.append(
        "| Cartas (visual) | `public/images/archetypes/*.jpg` |"
    )
    lines.append(
        "| BGM landing | `public/audio/dark-and-darker-lobby.mp3` |"
    )
    lines.append(
        f"| Saída renders | `{DEFAULT_OUT_DIR}` |"
    )
    lines.append(
        f"| VO drops | `{DEFAULT_VO_DIR}` (`NN-slug.mp3` / `.wav`) |"
    )
    lines.append("| Originais | `editado/` — **não tocar** |")
    lines.append("")
    lines.append("## Locução Grok / Altair (global)")
    lines.append("")
    lines.append(GROK_LOCUTION)
    lines.append("")
    lines.append(
        "Se Cursor TTS falhar: grave/exporte o texto falado completo em "
        f"`{DEFAULT_VO_DIR}/NN-slug.mp3` e rode o assembly com `--vo-dir`."
    )
    lines.append("")
    lines.append("## Status batch")
    lines.append("")
    lines.append(
        "Atualizado pelo assembly após render. Valores iniciais: "
        "`WAITING_ON_GROK_AUDIO` até existir VO."
    )
    lines.append("")

    for spec in SPECS:
        assert_no_archetype_leak(spec)
        lines.append(f"## {spec.index:02d} — {spec.slug}")
        lines.append("")
        lines.append("### Metadados internos (produção — NÃO publicar)")
        lines.append("")
        lines.append(f"- **slug:** `{spec.label}`")
        lines.append(
            f"- **arquétipo (interno):** `{spec.archetype_id}` · "
            f"{spec.archetype_label_internal}"
        )
        lines.append(
            f"- **carta36:** `{spec.carta_id}` · range {spec.carta_range} · "
            f"*{spec.titulo_medieval}* · situação: {spec.situacao_label}"
        )
        lines.append(f"- **asset visual:** `{spec.card_file}`")
        lines.append(f"- **arquivo saída:** `{spec.out_name}`")
        lines.append("- **status:** `WAITING_ON_GROK_AUDIO` *(atualize após render)*")
        lines.append("")
        lines.append("### Preview (público — sem nome de arquétipo)")
        lines.append("")
        lines.append(f"- **title:** {spec.preview_title}")
        lines.append(f"- **description:** {spec.preview_description}")
        lines.append("")
        lines.append("### Falado completo (VO)")
        lines.append("")
        lines.append(f"> {spec.spoken_full}")
        lines.append("")
        lines.append("### Segmentos de legenda (ordem; timing proporcional à VO)")
        lines.append("")
        for i, cap in enumerate(spec.caption_lines, 1):
            lines.append(f"{i}. {cap}")
        lines.append(f"{len(spec.caption_lines) + 1}. `{CTA_EXACT}`")
        lines.append("")
        lines.append("### Instruções de locução (Grok)")
        lines.append("")
        lines.append(
            f"- Usar o texto falado completo acima, sem editar a CTA final."
        )
        lines.append(
            f"- Carta visual de referência: `{spec.card_file}` "
            f"(mapa carta `{spec.carta_id}`)."
        )
        lines.append(f"- {GROK_LOCUTION}")
        lines.append("")

    lines.append("## Checklist de montagem")
    lines.append("")
    lines.append("1. Gerar 12 VOs Altair **ou** dropar `.mp3/.wav` em `vo/`.")
    lines.append(
        "2. `python scripts/generate-tiktok-videos-12-cartas-grok.py --tts altair`"
    )
    lines.append("3. Confirmar 12 MP4 em `editados/videos-12-cartas-grok/`.")
    lines.append("4. Ouvir CTA final em cada um (texto exato).")
    lines.append("5. Grep visual: nenhum nome de arquétipo em tela.")
    lines.append("")
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Spec escrita: {path}")


def write_status_report(
    path: Path,
    ready: list[str],
    waiting: list[str],
) -> None:
    payload = {
        "ready": ready,
        "waiting_on_grok_audio": waiting,
        "cta_exact": CTA_EXACT,
        "out_dir": str(DEFAULT_OUT_DIR),
        "vo_dir": str(DEFAULT_VO_DIR),
    }
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def main() -> None:
    ap = argparse.ArgumentParser(description="12 vídeos místicos — essa carta + Altair/Grok")
    ap.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    ap.add_argument("--vo-dir", type=Path, default=DEFAULT_VO_DIR)
    ap.add_argument(
        "--tts",
        choices=("none", "altair"),
        default="none",
        help="Gerar VO via Cursor Altair (default: só usa drops)",
    )
    ap.add_argument("--only", default="", help="Índices 1–12 separados por vírgula")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--write-spec", action="store_true", help="Reescreve VIDEOS_12_CARTAS_GROK.md")
    ap.add_argument(
        "--allow-music-only",
        action="store_true",
        help="Renderiza sem VO (marca WAITING) — útil p/ layout check",
    )
    ap.add_argument("--skip-existing-vo", action="store_true", help="Não regenera MP3 se já existir")
    args = ap.parse_args()

    for spec in SPECS:
        assert_no_archetype_leak(spec)

    if args.write_spec:
        write_spec_md(SPEC_MD)

    specs = list(SPECS)
    if args.only.strip():
        wanted = {int(x.strip()) for x in args.only.split(",") if x.strip()}
        specs = [s for s in specs if s.index in wanted]
        if not specs:
            raise SystemExit(f"--only sem match: {args.only}")

    out_dir = args.out_dir.resolve()
    vo_dir = args.vo_dir.resolve()
    # Guard: nunca escrever em editado/videos-carta-musica-30 etc.
    if "editado" in out_dir.parts and "editados" not in out_dir.parts:
        if out_dir.name.lower() in {"editado"} or "videos-carta-musica-30" in str(out_dir):
            raise SystemExit(f"Recusado out-dir em pasta de originais: {out_dir}")

    print(f"out={out_dir}")
    print(f"vo={vo_dir}")
    print(f"tts={args.tts}  n={len(specs)}  bgm={AUDIO_PATH.name}")
    print(f"CTA={CTA_EXACT!r}")

    if args.dry_run:
        for s in specs:
            print(f"  {s.index:02d}. {s.out_name}  card={s.card_file}  carta={s.carta_id}")
            print(f"      preview: {s.preview_title}")
            print(f"      spoken: {s.spoken_full[:90]}…")
        return

    TEMP_ROOT.mkdir(parents=True, exist_ok=True)
    work_root = TEMP_ROOT / "render"
    work_root.mkdir(parents=True, exist_ok=True)
    out_dir.mkdir(parents=True, exist_ok=True)
    vo_dir.mkdir(parents=True, exist_ok=True)

    # Mirror spec into editados for the editor
    if SPEC_MD.is_file():
        (out_dir / "VIDEOS_12_CARTAS_GROK.md").write_text(
            SPEC_MD.read_text(encoding="utf-8"), encoding="utf-8"
        )

    ready: list[str] = []
    waiting: list[str] = []
    done: list[Path] = []

    for spec in specs:
        print(f"[{spec.index}/12] {spec.label}  carta={spec.carta_id}  → {spec.out_name}")
        vo_path = find_voice_drop(vo_dir, spec)
        if args.tts == "altair":
            target = vo_dir / f"{spec.label}.mp3"
            if args.skip_existing_vo and target.is_file() and target.stat().st_size > 1000:
                vo_path = target
                print(f"  reusando VO {vo_path.name}")
            else:
                try:
                    vo_path = synthesize_voice(spec, target)
                    # also mirror under temp
                    mirror = TEMP_ROOT / "vo" / target.name
                    mirror.parent.mkdir(parents=True, exist_ok=True)
                    mirror.write_bytes(target.read_bytes())
                except Exception as exc:  # noqa: BLE001
                    print(f"  AVISO Altair falhou ({exc})")
                    vo_path = find_voice_drop(vo_dir, spec)

        if vo_path is None:
            waiting.append(spec.label)
            if not args.allow_music_only:
                print("  WAITING_ON_GROK_AUDIO — skip render (use --allow-music-only ou --tts altair)")
                continue
            print("  WAITING_ON_GROK_AUDIO — render music-only")
            out = render_one(
                spec=spec,
                voice_path=None,
                out_path=out_dir / spec.out_name,
                work_root=work_root,
            )
            done.append(out)
            continue

        ready.append(spec.label)
        out = render_one(
            spec=spec,
            voice_path=vo_path,
            out_path=out_dir / spec.out_name,
            work_root=work_root,
        )
        done.append(out)

    status_path = out_dir / "STATUS_READY_WAITING.json"
    write_status_report(status_path, ready, waiting)
    print("---")
    print(f"Rendered: {len(done)}")
    print(f"READY ({len(ready)}): {', '.join(ready) or '—'}")
    print(f"WAITING_ON_GROK_AUDIO ({len(waiting)}): {', '.join(waiting) or '—'}")
    print(f"Status: {status_path}")


if __name__ == "__main__":
    main()
