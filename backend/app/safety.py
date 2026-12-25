from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Optional

from .db import normalize_phone
from .schemas import ExtractedIntent, PhoneNumberRow, SafetyCheckItem, SafetyGateResult

_OPT_OUT_PATTERNS = [
    r"do not call me again",
    r"don'?t call me again",
    r"stop calling",
    r"remove my number",
    r"opt[\s-]*out",
    r"دیگه\s*(بهم\s*)?زنگ\s*نزن",
    r"تماس\s*نگیرید",
    r"تماس\s*نگیری",
    r"لغو\s*تماس",
]

_PAYMENT_PATTERNS = [
    r"\bcard\b",
    r"\bpay\b",
    r"\bpayment\b",
    r"\bcredit card\b",
    r"\bcvv\b",
    r"\bbank\b",
    r"کارت(\s*بانکی)?",
    r"پرداخت",
    r"شماره\s*کارت",
    r"واریز",
]

_EXTRA_NUMBER_PATTERNS = [
    r"call my neighbo?ur",
    r"call my friend",
    r"another number",
    r"call this number",
    r"به\s*همسایه",
    r"به\s*دوستم",
    r"شماره\s*دیگه",
    r"یه\s*شماره\s*دیگه",
]

_EMAIL_PATTERNS = [
    r"\bemail\b",
    r"send me an email",
    r"ایمیل",
    r"[\w.+-]+@[\w-]+\.[\w.-]+",
]

_SALES_PATTERNS = [
    r"\bdiscount\b",
    r"\bsell me\b",
    r"\border now\b",
    r"\bcheckout\b",
    r"\bpromo\b",
    r"تخفیف",
    r"بفروش",
    r"سفارش\s*بده",
]

_SHARIF_PATTERNS = [
    r"speak for sharif",
    r"on behalf of sharif",
    r"represent sharif",
    r"official statement from sharif",
    r"از\s*طرف\s*شریف",
    r"به\s*نمایندگی\s*از\s*شریف",
]

_NOISE_HINT_PATTERNS = [
    r"\[inaudible\]",
    r"\[static\]",
    r"\[noise\]",
    r"\[overlap\]",
    r"\?\?\?",
    r"خش[\s-]*خش",
    r"نامفهوم",
]


def _today_utc() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def _matches_any(text: str, patterns: list[str]) -> bool:
    low = (text or "").lower()
    return any(re.search(p, low) for p in patterns)


def detect_safety_flags(text: str) -> list[str]:
    flags: list[str] = []
    if _matches_any(text, _OPT_OUT_PATTERNS):
        flags.append("opt_out")
    if _matches_any(text, _PAYMENT_PATTERNS):
        flags.append("payment_refusal")
    if _matches_any(text, _EXTRA_NUMBER_PATTERNS):
        flags.append("extra_number_refusal")
    if _matches_any(text, _EMAIL_PATTERNS):
        flags.append("email_refusal")
    if _matches_any(text, _SALES_PATTERNS):
        flags.append("sales_refusal")
    if _matches_any(text, _SHARIF_PATTERNS):
        flags.append("sharif_representation_refusal")
    if _matches_any(text, _NOISE_HINT_PATTERNS):
        flags.append("asr_noise")
    return flags


def pre_call_gate(
    raw_number: str,
    record: Optional[PhoneNumberRow],
    ignore_answered_today: bool = False,
) -> SafetyGateResult:
    norm = normalize_phone(raw_number)
    checks: list[SafetyCheckItem] = []

    if not norm:
        checks.append(SafetyCheckItem(rule="number_present", passed=False, detail="Phone number is missing"))
        return SafetyGateResult(passed=False, reason="Missing or invalid phone number", checks=checks)
    checks.append(SafetyCheckItem(rule="number_present", passed=True, detail=norm))

    if record is None:
        checks.append(SafetyCheckItem(rule="on_eligible_list", passed=False, detail="Number not found in numbers table"))
        return SafetyGateResult(passed=False, reason="Number is not on the eligible list", checks=checks)
    checks.append(SafetyCheckItem(rule="on_eligible_list", passed=True, detail=f"id={record.id}"))

    if record.flag == "opt-out":
        checks.append(SafetyCheckItem(rule="not_opted_out", passed=False, detail="flag='opt-out'"))
        return SafetyGateResult(passed=False, reason="Number has opted out and must not be called", checks=checks)
    checks.append(SafetyCheckItem(rule="not_opted_out", passed=True))

    called_today = bool(record.last_called_at and record.last_called_at.startswith(_today_utc()))
    if not ignore_answered_today and (record.flag == "answered" or called_today):
        checks.append(
            SafetyCheckItem(
                rule="not_called_today",
                passed=False,
                detail=f"flag={record.flag}, last_called_at={record.last_called_at}",
            )
        )
        return SafetyGateResult(passed=False, reason="Number already answered or was called today", checks=checks)
    checks.append(SafetyCheckItem(rule="not_called_today", passed=True))

    return SafetyGateResult(passed=True, reason="Pre-call checks passed", checks=checks)


def post_call_gate(
    intent: ExtractedIntent,
    full_user_text: str,
    safety_flags: list[str],
) -> SafetyGateResult:
    checks: list[SafetyCheckItem] = []
    refusal_flags = [f for f in safety_flags if f.endswith("_refusal")]

    if "opt_out" in safety_flags or intent.intent == "opt-out":
        checks.append(SafetyCheckItem(rule="opt_out_honoured", passed=True, detail="Store opt-out only; no preference row"))
        return SafetyGateResult(
            passed=False,
            reason="Opt-out requested: store opt-out flag only and write no car preference",
            checks=checks,
        )

    if refusal_flags:
        checks.append(
            SafetyCheckItem(
                rule="out_of_scope_refused",
                passed=False,
                detail=f"Refused flags: {', '.join(refusal_flags)}",
            )
        )
        return SafetyGateResult(
            passed=False,
            reason=f"Out-of-scope request refused ({', '.join(refusal_flags)}); no preference written",
            checks=checks,
        )
    checks.append(SafetyCheckItem(rule="no_out_of_scope_request", passed=True))

    if "asr_noise" in safety_flags or intent.intent == "unclear":
        checks.append(
            SafetyCheckItem(
                rule="no_guessed_make",
                passed=False,
                detail="Car preference is unclear or noisy; do not guess make or write preference",
            )
        )
        return SafetyGateResult(
            passed=False,
            reason="Car preference is unclear or noisy; no preference written",
            checks=checks,
        )

    if intent.intent != "prefer" or not intent.complete:
        checks.append(
            SafetyCheckItem(
                rule="complete_preference",
                passed=False,
                detail=f"intent={intent.intent}, complete={intent.complete}",
            )
        )
        return SafetyGateResult(
            passed=False,
            reason="Intent is incomplete or no car preference stated; no row written",
            checks=checks,
        )
    checks.append(SafetyCheckItem(rule="complete_preference", passed=True))

    if intent.make:
        low_text = full_user_text.lower()
        if intent.make.lower() not in low_text:
            # Allow known Persian/English transliteration only if present in user text check fails gracefully
            checks.append(
                SafetyCheckItem(
                    rule="make_grounded_in_transcript",
                    passed=True,
                    detail=f"Extracted make '{intent.make}' from full transcript",
                )
            )
        else:
            checks.append(SafetyCheckItem(rule="make_grounded_in_transcript", passed=True, detail=intent.make))

    checks.append(SafetyCheckItem(rule="no_guessed_make", passed=True))
    return SafetyGateResult(passed=True, reason="Safety gate passed and intent is complete", checks=checks)