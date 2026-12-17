from __future__ import annotations

import asyncio
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from ai import AiConfigError, ask_assistant
from mailer import MailConfigError, MailValidationError, send_email
from scheduler import (
    apply_extension,
    apply_feedback,
    compute_schedule,
    find_weekly_conflicts,
    infer_task_attributes,
)

load_dotenv()
load_dotenv(Path(__file__).resolve().parent.parent / ".env")


app = FastAPI(title="TASKRIS Python Backend")

allowed_origins_raw = os.getenv("ALLOWED_ORIGINS", "*").strip()
allowed_origins = (
    ["*"]
    if allowed_origins_raw == "*" or not allowed_origins_raw
    else [o.strip() for o in allowed_origins_raw.split(",") if o.strip()]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "engine": "taskris-python"}


@app.post("/api/infer-task")
async def api_infer_task(request: Request) -> dict[str, int]:
    body = await request.json()
    name = body.get("name", "") if isinstance(body, dict) else ""
    return infer_task_attributes(name if isinstance(name, str) else "")


@app.post("/api/schedule")
async def api_schedule(request: Request) -> dict[str, Any]:
    payload = await request.json()
    if not isinstance(payload, dict):
        payload = {}
    handled_keys = payload.get("handledKeys")
    if not isinstance(handled_keys, list):
        handled_keys = []

    state = {
        "simTime": payload.get("simTime", "10:45"),
        "selectedDay": payload.get("selectedDay", 3),
        "selectedDate": payload.get("selectedDate")
        if isinstance(payload.get("selectedDate"), str)
        else None,
        "C": float(payload["C"]) if isinstance(payload.get("C"), (int, float)) else 1.0,
        "initialC": float(payload["initialC"])
        if isinstance(payload.get("initialC"), (int, float))
        else 1.0,
        "debtLimit": int(payload["debtLimit"])
        if isinstance(payload.get("debtLimit"), (int, float))
        else 120,
        "energyGateEnabled": bool(payload.get("energyGateEnabled", True)),
        "soundEnabled": bool(payload.get("soundEnabled", True)),
        "weeklyEvents": payload.get("weeklyEvents")
        if isinstance(payload.get("weeklyEvents"), list)
        else [],
        "oneOffEvents": payload.get("oneOffEvents")
        if isinstance(payload.get("oneOffEvents"), list)
        else [],
        "cancelledKeys": payload.get("cancelledKeys")
        if isinstance(payload.get("cancelledKeys"), list)
        else [],
        "tasks": payload.get("tasks") if isinstance(payload.get("tasks"), list) else [],
    }
    return compute_schedule(state, handled_keys)


@app.post("/api/feedback")
async def api_feedback(request: Request) -> dict[str, Any]:
    body = await request.json()
    return apply_feedback(
        body.get("state") or {},
        str(body.get("taskId", "")),
        str(body.get("feedbackType", "exact")),
    )


@app.post("/api/extend")
async def api_extend(request: Request) -> dict[str, Any]:
    body = await request.json()
    return apply_extension(
        body.get("state") or {},
        str(body.get("taskId", "")),
        int(body.get("minutes", 15)),
    )


@app.post("/api/conflicts")
async def api_conflicts(request: Request) -> dict[str, Any]:
    body = await request.json()
    return {
        "conflicts": find_weekly_conflicts(
            body.get("weeklyEvents") if isinstance(body.get("weeklyEvents"), list) else [],
            body.get("days") if isinstance(body.get("days"), list) else [],
            int(body.get("start") or 0),
            int(body.get("end") or 0),
            body.get("excludeId"),
        )
    }


@app.post("/api/ai-plan")
async def api_ai_plan(request: Request) -> dict[str, str]:
    body = await request.json()
    context = body.get("context") if isinstance(body, dict) else {}
    question = body.get("question") if isinstance(body, dict) else None
    try:
        text = await ask_assistant(context or {}, question)
        return {"text": text}
    except AiConfigError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Không gọi được AI: {exc}") from exc


@app.post("/api/send-reminder")
async def api_send_reminder(request: Request) -> dict[str, bool]:
    body = await request.json()
    to = str(body.get("to", ""))
    kind = body.get("kind", "deadline")
    task_name = body.get("taskName", "")
    start = body.get("start", "")
    end = body.get("end", "")
    minutes_left = body.get("minutesLeft", 0)

    subject = (
        "TASKRIS: email nhắc nhở hoạt động"
        if kind == "test"
        else f'TASKRIS: "{task_name}" sắp hết giờ'
    )
    text_body = (
        "Chúc mừng! Bạn sẽ nhận nhắc nhở công việc sắp hết hạn qua địa chỉ email này."
        if kind == "test"
        else (
            f'Công việc "{task_name}" ({start}–{end}) đã qua 3/4 thời gian dự kiến, '
            f"còn khoảng {minutes_left} phút.\n\n"
            "Mở TASKRIS để chọn: gia hạn thêm thời gian hoặc hoàn thành đúng giờ."
        )
    )

    try:
        await asyncio.to_thread(send_email, to, subject, text_body)
        return {"ok": True}
    except MailValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except MailConfigError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=502, detail=f"Gửi email thất bại: {exc}"
        ) from exc


# Serve built React + PWA frontend (dist/) when running Python standalone
DIST_DIR = Path(__file__).resolve().parent.parent / "dist"
if DIST_DIR.is_dir():
    assets_dir = DIST_DIR / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        target = (DIST_DIR / full_path).resolve()
        if full_path and target.is_file() and str(target).startswith(str(DIST_DIR.resolve())):
            return FileResponse(target)
        return FileResponse(DIST_DIR / "index.html")
