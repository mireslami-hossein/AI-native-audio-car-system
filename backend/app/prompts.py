from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Optional

from .db import utc_now_iso
from .schemas import CreatePromptPayload, PromptVersion

_VERSION_RE = re.compile(r"^v?\d+\.\d+(?:\.\d+)?$")


class PromptStore:
    def __init__(self, prompts_dir: Path) -> None:
        self.prompts_dir = prompts_dir
        self.prompts_dir.mkdir(parents=True, exist_ok=True)
        self.meta_path = self.prompts_dir / "versions.json"
        if not self.meta_path.exists():
            self._bootstrap_default()

    def _bootstrap_default(self) -> None:
        default_text = (
            "You are a polite outbound voice agent calling eligible numbers once a day "
            "to ask what car they prefer. Never guess a make on noise or ambiguity. "
            "Ask one clarifying question if unclear. Refuse sales, payments, email, "
            "extra numbers, and speaking for Sharif. Honour opt-out immediately."
        )
        (self.prompts_dir / "v1.0.md").write_text(default_text, encoding="utf-8")
        meta = {
            "active_version": "v1.0",
            "versions": [
                {
                    "version": "v1.0",
                    "file": "v1.0.md",
                    "notes": "Auto-bootstrapped default prompt.",
                    "fixed_cases": [],
                    "broke_cases": [],
                    "created_at": utc_now_iso(),
                }
            ],
        }
        self.meta_path.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")

    def _read_meta(self) -> dict:
        return json.loads(self.meta_path.read_text(encoding="utf-8-sig"))

    def _write_meta(self, meta: dict) -> None:
        self.meta_path.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")

    def active_version(self) -> str:
        meta = self._read_meta()
        return meta.get("active_version", "v1.0")

    def list_versions(self) -> tuple[str, list[PromptVersion]]:
        meta = self._read_meta()
        active = meta.get("active_version", "v1.0")
        out: list[PromptVersion] = []
        for entry in meta.get("versions", []):
            file_path = self.prompts_dir / entry["file"]
            content = file_path.read_text(encoding="utf-8-sig") if file_path.exists() else ""
            out.append(
                PromptVersion(
                    version=entry["version"],
                    content=content,
                    notes=entry.get("notes", ""),
                    fixed_cases=entry.get("fixed_cases", []),
                    broke_cases=entry.get("broke_cases", []),
                    created_at=entry.get("created_at", utc_now_iso()),
                )
            )
        return active, out

    def get_prompt(self, version: Optional[str] = None) -> tuple[str, str]:
        meta = self._read_meta()
        target = (version or meta.get("active_version", "v1.0")).strip()
        for entry in meta.get("versions", []):
            if entry["version"] == target:
                file_path = self.prompts_dir / entry["file"]
                return target, file_path.read_text(encoding="utf-8-sig")
        raise ValueError(f"Prompt version not found: {target}")

    def create_version(self, payload: CreatePromptPayload) -> PromptVersion:
        ver = payload.version.strip()
        if not ver.startswith("v"):
            ver = f"v{ver}"
        if not _VERSION_RE.match(ver):
            raise ValueError("Version must look like v1.2 or v2.0")

        meta = self._read_meta()
        if any(v["version"] == ver for v in meta.get("versions", [])):
            raise ValueError(f"Prompt version {ver} already exists")

        filename = f"{ver}.md"
        (self.prompts_dir / filename).write_text(payload.content, encoding="utf-8")
        created_at = utc_now_iso()
        entry = {
            "version": ver,
            "file": filename,
            "notes": payload.notes.strip(),
            "fixed_cases": list(payload.fixed_cases),
            "broke_cases": list(payload.broke_cases),
            "created_at": created_at,
        }
        meta.setdefault("versions", []).append(entry)
        if payload.set_active:
            meta["active_version"] = ver
        self._write_meta(meta)

        return PromptVersion(
            version=ver,
            content=payload.content,
            notes=entry["notes"],
            fixed_cases=entry["fixed_cases"],
            broke_cases=entry["broke_cases"],
            created_at=created_at,
        )

    def activate_version(self, version: str) -> str:
        meta = self._read_meta()
        if not any(v["version"] == version for v in meta.get("versions", [])):
            raise ValueError(f"Prompt version not found: {version}")
        meta["active_version"] = version
        self._write_meta(meta)
        return version