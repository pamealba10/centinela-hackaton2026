"""LLM opcional. Si no hay API key, hay timeout o la respuesta no es válida,
se usa SIEMPRE la plantilla fija: el demo no depende de la red."""
import os
from typing import Optional

import httpx

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:  # python-dotenv es opcional
    pass

API_URL = "https://api.anthropic.com/v1/messages"
SYSTEM = (
    "Eres el asistente de comunicación de Centinela Redpack. Escribes en español de México, "
    "con tono cálido, claro y breve. Nunca inventas datos, folios, horarios ni opciones."
)


def _ask(prompt: str) -> Optional[str]:
    key = os.getenv("ANTHROPIC_API_KEY")
    if not key:
        return None
    try:
        r = httpx.post(
            API_URL,
            headers={"x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"},
            json={
                "model": os.getenv("LLM_MODEL", "claude-haiku-5-5"),
                "max_tokens": 300,
                "system": SYSTEM,
                "messages": [{"role": "user", "content": prompt}],
            },
            timeout=float(os.getenv("LLM_TIMEOUT_SECONDS", "4")),
        )
        r.raise_for_status()
        blocks = r.json().get("content", [])
        text = "".join(b.get("text", "") for b in blocks if b.get("type") == "text").strip()
        return text or None
    except Exception:
        return None


def _valid(out: Optional[str], must_keep: list[str], max_len: int) -> bool:
    return bool(out) and len(out) <= max_len and all(k in out for k in must_keep)


def polish_message(template: str, must_keep: list[str]) -> tuple[str, str]:
    """Reescribe la plantilla aprobada con mejor redacción. Devuelve (texto, fuente)."""
    out = _ask(
        "Reescribe este mensaje de WhatsApp para un cliente. Máximo 300 caracteres. "
        "Conserva exactamente folios y horarios. No agregues datos nuevos. "
        f"Devuelve solo el mensaje.\n\nMensaje:\n{template}"
    )
    if _valid(out, must_keep, 500):
        return out, "llm"
    return template, "template"


def summarize_case(template: str, must_keep: list[str]) -> tuple[str, str]:
    """Resume el caso para el agente de soporte en máximo 2 frases."""
    out = _ask(
        "Resume este caso para un agente de soporte en máximo 2 frases, sin inventar datos. "
        f"Devuelve solo el resumen.\n\nCaso:\n{template}"
    )
    if _valid(out, must_keep, 400):
        return out, "llm"
    return template, "template"
