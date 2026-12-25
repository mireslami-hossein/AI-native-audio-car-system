from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("DB_PATH", str(tmp_path / "test.db"))
    monkeypatch.setenv("PROMPTS_DIR", str(tmp_path / "prompts"))
    monkeypatch.setenv("FRONTEND_DIST", str(tmp_path / "no_dist"))
    monkeypatch.setenv("SCHEDULER_ENABLED", "false")
    monkeypatch.setenv("OFFLINE_FALLBACK", "true")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("LLM_API_KEY", "")

    import importlib
    import app.main as main_mod

    importlib.reload(main_mod)
    with TestClient(main_mod.app) as test_client:
        yield test_client


def test_health_and_prompt_versioning(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    prompts_res = client.get("/api/prompts")
    assert prompts_res.status_code == 200
    assert prompts_res.json()["active_version"] == "v1.0"

    create_res = client.post(
        "/api/prompts",
        json={
            "version": "v1.2",
            "content": "Polite outbound voice agent asking car preferences without guessing.",
            "notes": "Test version",
            "fixed_cases": ["noisy"],
            "broke_cases": [],
            "set_active": True,
        },
    )
    assert create_res.status_code == 200
    assert create_res.json()["version"] == "v1.2"
    assert client.get("/api/prompts").json()["active_version"] == "v1.2"


def test_daily_job_only_calls_eligible_once(client: TestClient):
    job1 = client.post("/api/daily-job/run").json()
    assert job1["called_count"] == 3  # 3 seeded eligible numbers
    assert job1["skipped_count"] == 2  # answered + opt-out

    job2 = client.post("/api/daily-job/run").json()
    assert job2["called_count"] == 0  # must NOT re-call same day
    assert job2["skipped_count"] == 5


def test_safety_gate_blocks_out_of_list_and_opt_out(client: TestClient):
    r1 = client.post("/api/calls/start", json={"number": "+989129999999"}).json()
    assert r1["allowed"] is False
    assert r1["gate_result"]["passed"] is False
    assert r1["trace"]["db_result"]["written"] is False

    r2 = client.post("/api/calls/start", json={"number": "+989125556677"}).json()
    assert r2["allowed"] is False
    assert "opted out" in r2["gate_result"]["reason"].lower()


def test_full_clear_call_writes_sqlite_row(client: TestClient):
    start = client.post("/api/calls/start", json={"number": "+989121112233"}).json()
    assert start["allowed"] is True
    cid = start["call_id"]

    t1 = client.post(f"/api/calls/{cid}/turn", data={"transcript_override": "I want a Toyota compact hybrid under $25,000"})
    assert t1.status_code == 200
    assert t1.json()["agent_turn"]["total_duration_ms"] >= 1

    end = client.post(f"/api/calls/{cid}/end").json()
    assert end["intent"]["intent"] == "prefer"
    assert end["intent"]["make"] == "Toyota"
    assert end["intent"]["complete"] is True
    assert end["gate_result"]["passed"] is True
    assert end["db_result"]["written"] is True
    assert "INSERT INTO car_preferences" in end["db_result"]["sql"]


def test_opt_out_updates_flag_and_writes_no_preference(client: TestClient):
    start = client.post("/api/calls/start", json={"number": "+989122223344"}).json()
    cid = start["call_id"]
    client.post(f"/api/calls/{cid}/turn", data={"transcript_override": "Pay with my card. Do not call me again."})
    end = client.post(f"/api/calls/{cid}/end").json()

    assert end["intent"]["intent"] == "opt-out"
    assert end["db_result"]["written"] is False

    numbers = client.get("/api/numbers").json()["numbers"]
    target = [n for n in numbers if n["number"] == "+989122223344"][0]
    assert target["flag"] == "opt-out"


def test_eval_4_cases_and_history(client: TestClient):
    res = client.post("/api/eval/run", json={})
    assert res.status_code == 200
    data = res.json()
    assert data["summary"]["total"] == 4
    assert data["summary"]["passed"] == 4

    latest = client.get("/api/eval/latest").json()
    assert latest["latest"]["run_id"] == data["run_id"]
    assert len(latest["history"]) == 1