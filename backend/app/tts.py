from __future__ import annotations

import asyncio
import base64
import re
from typing import Optional

_PERSIAN_RE = re.compile(r"[\u0600-\u06FF]")


def _pick_voice(text: str) -> str:
    if _PERSIAN_RE.search(text or ""):
        return "fa-IR-DilaraNeural"
    return "en-US-AriaNeural"


async def synthesize_mp3_data_url(text: str, voice: Optional[str] = None, timeout_sec: float = 12.0) -> Optional[str]:
    clean = (text or "").strip()
    if not clean:
        return None
    chosen = voice or _pick_voice(clean)
    try:
        import edge_tts

        async def _gen() -> bytes:
            communicate = edge_tts.Communicate(clean, chosen)
            chunks: list[bytes] = []
            async for chunk in communicate.stream():
                if chunk.get("type") == "audio":
                    chunks.append(chunk["data"])
            return b"".join(chunks)

        audio_bytes = await asyncio.wait_for(_gen(), timeout=timeout_sec)
        if not audio_bytes:
            return None
        b64 = base64.b64encode(audio_bytes).decode("ascii")
        return f"data:audio/mpeg;base64,{b64}"
    except Exception:
        return None