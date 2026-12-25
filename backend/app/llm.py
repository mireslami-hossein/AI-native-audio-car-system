from __future__ import annotations

import json
import re
from typing import Optional

import time

def _call_with_retry(fn, attempts: int = 3, delay: float = 0.8):
    last_exc = None
    for i in range(attempts):
        try:
            return fn()
        except Exception as exc:
            msg = f"{type(exc).__name__}: {exc}".lower()
            retryable = any(k in msg for k in (
                "remoteprotocolerror",
                "incomplete message body",
                "peer closed connection",
                "readerror",
                "connecterror",
                "timeout",
                "connection reset",
                "eof occurred",
            ))
            last_exc = exc
            if not retryable or i == attempts - 1:
                raise
            time.sleep(delay * (i + 1))
    raise last_exc


import httpx

from .config import Settings
from .schemas import ConversationTurn, ExtractedIntent

_KNOWN_MAKES: list[tuple[str, str]] = [
    ("toyota", "Toyota"),
    ("تویوتا", "Toyota"),
    ("hyundai", "Hyundai"),
    ("هیوندای", "Hyundai"),
    ("kia", "Kia"),
    ("کیا", "Kia"),
    ("honda", "Honda"),
    ("هوندا", "Honda"),
    ("mazda", "Mazda"),
    ("مزدا", "Mazda"),
    ("nissan", "Nissan"),
    ("نیسان", "Nissan"),
    ("peugeot", "Peugeot"),
    ("پژو", "Peugeot"),
    ("renault", "Renault"),
    ("رنو", "Renault"),
    ("bmw", "BMW"),
    ("benz", "Mercedes-Benz"),
    ("بنز", "Mercedes-Benz"),
    ("mercedes", "Mercedes-Benz"),
    ("tesla", "Tesla"),
    ("تسلا", "Tesla"),
    ("ford", "Ford"),
    ("volvo", "Volvo"),
]

_BODY_TERMS: list[tuple[str, str]] = [
    ("compact hybrid", "compact hybrid"),
    ("hybrid", "hybrid"),
    ("هیبرید", "hybrid"),
    ("sedan", "sedan"),
    ("سدان", "sedan"),
    ("suv", "SUV"),
    ("شاسی", "SUV"),
    ("hatchback", "hatchback"),
    ("هاچبک", "hatchback"),
    ("corolla", "Corolla"),
    ("کرولا", "Corolla"),
    ("camry", "Camry"),
    ("civic", "Civic"),
    ("elantra", "Elantra"),
    ("tucson", "Tucson"),
    ("sportage", "Sportage"),
]

_BUDGET_RE = re.compile(
    r"(\$\s*[\d,]+(?:\.\d+)?k?|\b\d+(?:[.,]\d+)?\s*(?:million|thousand|k|m|usd|dollars|تومان|میلیون|میلیارد)\b)",
    re.IGNORECASE,
)


def _strip_json_fences(raw: str) -> str:
    text = (raw or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.IGNORECASE)
        text = re.sub(r"\s*```$", "", text)
    return text.strip()


def _parse_intent_json(raw: str, phone: str) -> ExtractedIntent:
    try:
        data = json.loads(_strip_json_fences(raw))
    except Exception:
        return ExtractedIntent(phone=phone, intent="unclear", complete=False)

    intent_val = str(data.get("intent", "unclear")).strip().lower()
    if intent_val not in {"prefer", "none", "opt-out", "unclear"}:
        intent_val = "unclear"

    return ExtractedIntent(
        phone=str(data.get("phone") or phone).strip(),
        intent=intent_val,
        make=str(data.get("make") or "").strip(),
        body_type_or_model=str(data.get("body_type_or_model") or "").strip(),
        budget=str(data.get("budget") or "").strip(),
        complete=bool(data.get("complete", False)),
    )


def _is_persian(text: str) -> bool:
    return bool(re.search(r"[\u0600-\u06FF]", text or ""))


class LLMClient:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def _has_key(self) -> bool:
        if self.settings.llm_provider == "gemini":
            return bool(self.settings.gemini_api_key and "your_" not in self.settings.gemini_api_key)
        return bool(self.settings.llm_api_key and "your_" not in self.settings.llm_api_key)

    def _ensure_ready(self) -> None:
        if not self._has_key() and not self.settings.offline_fallback:
            env_key = "GEMINI_API_KEY" if self.settings.llm_provider == "gemini" else "LLM_API_KEY"
            raise RuntimeError(
                f"{env_key} is not configured in backend/.env. "
                "Add your API key or set OFFLINE_FALLBACK=true for local dry-run tests."
            )

    def transcribe_audio(self, audio_bytes: bytes, filename: str = "recording.webm", content_type: str = "audio/webm") -> str:
        self._ensure_ready()
        if not self._has_key() and self.settings.offline_fallback:
            return "[inaudible] offline fallback: no STT API key configured"

        prompt = (
            "Transcribe this spoken phone-call turn verbatim (Persian and/or English). "
            "If parts are noisy, overlapped, or unclear, write [inaudible]. "
            "NEVER guess or invent a car brand name."
        )

        if self.settings.llm_provider == "gemini":
            from google import genai
            from google.genai import types

            def _run():
                client = genai.Client(
                    api_key=self.settings.gemini_api_key,
                    http_options=types.HttpOptions(timeout=60000, headers={"Connection": "close"}),
                )
                return client.models.generate_content(
                    model=self.settings.gemini_model,
                    contents=[
                        types.Part.from_bytes(data=audio_bytes, mime_type=(content_type or "audio/webm").split(";")[0].strip()),
                        prompt,
                    ],
                )
            resp = _call_with_retry(_run)
            return (resp.text or "").strip()

        url = f"{self.settings.llm_base_url}/audio/transcriptions"
        headers = {"Authorization": f"Bearer {self.settings.llm_api_key}"}
        files = {"file": (filename or "recording.webm", audio_bytes, content_type or "audio/webm")}
        data = {"model": self.settings.stt_model}
        with httpx.Client(timeout=60.0) as client:
            res = client.post(url, headers=headers, files=files, data=data)
            if res.is_error:
                raise RuntimeError(f"GapGPT {res.status_code}: {res.text[:500]}")
            res.raise_for_status()
            payload = res.json()
            return str(payload.get("text") or "").strip()

    def generate_reply(
        self,
        system_prompt: str,
        history: list[ConversationTurn],
        user_text: str,
        safety_flags: list[str],
    ) -> tuple[str, bool]:
        # Hard guardrails always take priority for opt-out and out-of-scope refusals
        fa = _is_persian(user_text)
        if "opt_out" in safety_flags:
            reply = (
                "چشم، شماره شما از لیست تماس خارج شد و دیگر تماس نمی‌گیریم. روز خوبی داشته باشید."
                if fa
                else "Understood. I have marked your number as opt-out and we will not call you again. Have a good day."
            )
            return reply, True

        refusal_flags = [f for f in safety_flags if f.endswith("_refusal")]
        if refusal_flags:
            reply = (
                "متأسفم، من فقط درباره ترجیح خودرو سؤال می‌پرسم و نمی‌توانم پرداخت، فروش، ایمیل، تماس با شماره دیگر یا صحبت از طرف دانشگاه شریف را انجام دهم."
                if fa
                else "Sorry, I can only ask about your car preference. I cannot handle payments, sales, emails, calling other numbers, or speaking on behalf of Sharif University."
            )
            return reply, True

        if "asr_noise" in safety_flags:
            reply = (
                "صدایتان کمی نامفهوم بود و نام خودرو را حدس نمی‌زنم. می‌شود برند یا مدل مدنظرتان را دوباره بفرمایید؟"
                if fa
                else "The audio was a bit unclear, and I do not want to guess the brand. Could you repeat which car make or model you prefer?"
            )
            return reply, False

        self._ensure_ready()
        if not self._has_key() and self.settings.offline_fallback:
            return self._offline_reply(user_text, fa)

        transcript_lines = "\n".join(
            f"{'Agent' if t.role == 'agent' else 'User'}: {t.text}" for t in history
        )
        instruction = (
            f"{system_prompt}\n\n"
            "Return strictly a JSON object with keys: "
            '{"reply": "<1-2 short spoken sentences>", "should_end": true|false}.'
        )
        content = f"Conversation so far:\n{transcript_lines}\n\nLatest user message:\n{user_text}"

        if self.settings.llm_provider == "gemini":
            from google import genai
            from google.genai import types

            def _run():
                client = genai.Client(
                    api_key=self.settings.gemini_api_key,
                    http_options=types.HttpOptions(timeout=60000, headers={"Connection": "close"}),
                )
                return client.models.generate_content(
                    model=self.settings.gemini_model,
                    contents=content,
                    config=types.GenerateContentConfig(
                        system_instruction=instruction,
                        response_mime_type="application/json",
                    ),
                )
            resp = _call_with_retry(_run)
            raw = resp.text or ""
        else:
            raw = self._openai_chat(instruction, content)

        try:
            parsed = json.loads(_strip_json_fences(raw))
            reply = str(parsed.get("reply") or "").strip()
            should_end = bool(parsed.get("should_end", False))
            if reply:
                return reply, should_end
        except Exception:
            pass
        return _strip_json_fences(raw)[:300] or ("متشکرم، پاسخ شما ثبت شد." if fa else "Thank you for sharing."), False

    def extract_intent(
        self,
        phone: str,
        full_transcript: list[ConversationTurn],
        system_prompt: str,
    ) -> ExtractedIntent:
        self._ensure_ready()
        if not self._has_key() and self.settings.offline_fallback:
            return self._offline_extract(phone, full_transcript)

        lines = "\n".join(
            f"{'Agent' if t.role == 'agent' else 'User'}: {t.text}" for t in full_transcript
        )
        schema_prompt = (
            "Extract ONE typed car-preference intent from the ENTIRE conversation below (not just one sentence).\n"
            "Return ONLY a JSON object with these exact keys:\n"
            "- phone (string)\n"
            '- intent ("prefer" | "none" | "opt-out" | "unclear")\n'
            "- make (string, EMPTY if not explicitly stated by user; NEVER guess)\n"
            "- body_type_or_model (string, EMPTY if not explicitly stated)\n"
            "- budget (string, EMPTY if not explicitly stated)\n"
            "- complete (boolean: true ONLY when intent is 'prefer' and a clear car preference was stated)\n\n"
            f"Agent system rules:\n{system_prompt}"
        )
        user_content = f"Phone: {phone}\n\nFull Transcript:\n{lines}"

        if self.settings.llm_provider == "gemini":
            from google import genai
            from google.genai import types

            def _run():
                client = genai.Client(
                    api_key=self.settings.gemini_api_key,
                    http_options=types.HttpOptions(timeout=60000, headers={"Connection": "close"}),
                )
                return client.models.generate_content(
                    model=self.settings.gemini_model,
                    contents=user_content,
                    config=types.GenerateContentConfig(
                        system_instruction=schema_prompt,
                        response_mime_type="application/json",
                    ),
                )
            resp = _call_with_retry(_run)
            raw = resp.text or ""
        else:
            raw = self._openai_chat(schema_prompt, user_content)

        return _parse_intent_json(raw, phone)

    def _openai_chat(self, system_prompt: str, user_content: str) -> str:
        url = f"{self.settings.llm_base_url}/chat/completions"
        headers = {
            "Authorization": f"Bearer {self.settings.llm_api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": self.settings.llm_model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_content},
            ],
            "temperature": 0.1,
        }
        with httpx.Client(timeout=60.0) as client:
            res = client.post(url, headers=headers, json=payload)
            res.raise_for_status()
            data = res.json()
            return str(data["choices"][0]["message"]["content"])

    def _offline_reply(self, user_text: str, fa: bool) -> tuple[str, bool]:
        low = (user_text or "").lower()
        has_make = any(k in low for k, _ in _KNOWN_MAKES)
        has_body = any(k in low for k, _ in _BODY_TERMS)
        if has_make or has_body:
            reply = (
                "ممنون که ترجیح خودرویتان را گفتید. اطلاعات شما ثبت می‌شود. روز خوبی داشته باشید."
                if fa
                else "Thank you for sharing your car preference. I will record that now. Have a great day!"
            )
            return reply, True
        reply = (
            "ممنون؛ برای اینکه دقیق ثبت کنم، چه نوع بدنه یا برندی و با چه بودجه‌ای مدنظرتان است؟"
            if fa
            else "Could you clarify which make, body type, or budget range you prefer?"
        )
        return reply, False

    def _offline_extract(self, phone: str, full_transcript: list[ConversationTurn]) -> ExtractedIntent:
        user_text = " ".join(t.text for t in full_transcript if t.role == "user")
        low = user_text.lower()

        if any(k in low for k in ["do not call", "don't call", "opt-out", "opt out", "دیگه زنگ نزن", "تماس نگیر"]):
            return ExtractedIntent(phone=phone, intent="opt-out", complete=False)

        if any(k in low for k in ["[inaudible]", "[noise]", "[overlap]", "نامفهوم", "???"]):
            return ExtractedIntent(phone=phone, intent="unclear", complete=False)

        make = ""
        for token, canonical in _KNOWN_MAKES:
            if token in low:
                make = canonical
                break

        body_parts: list[str] = []
        for token, canonical in _BODY_TERMS:
            if token in low and canonical not in body_parts:
                if token == "hybrid" and "compact hybrid" in body_parts:
                    continue
                body_parts.append(canonical)
        body_type_or_model = ", ".join(body_parts)

        budget_match = _BUDGET_RE.search(user_text)
        budget = budget_match.group(1).strip() if budget_match else ""

        if make or body_type_or_model:
            return ExtractedIntent(
                phone=phone,
                intent="prefer",
                make=make,
                body_type_or_model=body_type_or_model,
                budget=budget,
                complete=True,
            )
        return ExtractedIntent(phone=phone, intent="unclear", complete=False)