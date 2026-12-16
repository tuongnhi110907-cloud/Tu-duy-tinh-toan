import os
from dataclasses import asdict
from typing import List, Literal, Optional

from dotenv import load_dotenv

load_dotenv()  # đọc python_backend/.env (chứa key, không đẩy lên git)

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from ai import ask_assistant
from mailer import send_email
from scheduler import (
    AppState,
    OneOffEvent,
    Task,
    WeeklyEvent,
    apply_extension,
    apply_feedback,
    compute_schedule,
    find_weekly_conflicts,
    infer_task_attributes,
)

app = FastAPI(title="TASKRIS Python Processing Backend", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get(
        "ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    ).split(","),
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class TaskIn(BaseModel):
    id: str
    name: str
    D: int = 30
    I: int = 3
    U: int = 2
    E: int = 2
    overdue: bool = False
    done: bool = False


class WeeklyEventIn(BaseModel):
    id: str
    name: str
    days: List[int]
    start: int
    end: int
    location: str = ""
    enabled: bool = True


class OneOffEventIn(BaseModel):
    id: str
    name: str
    day: int
    start: int
    end: int
    location: str = ""


class AppStateIn(BaseModel):
    simTime: str = "10:45"
    selectedDay: int = 3
    C: float = 1.0
    initialC: float = 1.0
    debtLimit: int = 120
    energyGateEnabled: bool = True
    soundEnabled: bool = True
    weeklyEvents: List[WeeklyEventIn] = []
    oneOffEvents: List[OneOffEventIn] = []
    cancelledKeys: List[str] = []
    tasks: List[TaskIn] = []
    handledKeys: List[str] = []  # các lời nhắc 3/4 đã xử lý (id:giờ kết thúc)


class InferRequest(BaseModel):
    name: str


class FeedbackRequest(BaseModel):
    state: AppStateIn
    taskId: str
    feedbackType: Literal["exact", "early", "late"]


class ConflictRequest(BaseModel):
    weeklyEvents: List[WeeklyEventIn]
    days: List[int]
    start: int
    end: int
    excludeId: Optional[str] = None


def to_domain_state(payload: AppStateIn) -> AppState:
    return AppState(
        sim_time=payload.simTime,
        selected_day=payload.selectedDay,
        C=payload.C,
        initial_C=payload.initialC,
        debt_limit=payload.debtLimit,
        energy_gate_enabled=payload.energyGateEnabled,
        sound_enabled=payload.soundEnabled,
        weekly_events=[WeeklyEvent(**ev.model_dump()) for ev in payload.weeklyEvents],
        one_off_events=[OneOffEvent(**ev.model_dump()) for ev in payload.oneOffEvents],
        cancelled_keys=payload.cancelledKeys,
        tasks=[Task(**t.model_dump()) for t in payload.tasks],
    )


@app.get("/api/health")
def health():
    return {"status": "ok", "engine": "taskris-python"}


@app.post("/api/infer-task")
def api_infer_task(req: InferRequest):
    return infer_task_attributes(req.name)


@app.post("/api/schedule")
def api_schedule(payload: AppStateIn):
    domain_state = to_domain_state(payload)
    return compute_schedule(domain_state, payload.handledKeys)


@app.post("/api/feedback")
def api_feedback(req: FeedbackRequest):
    updated = apply_feedback(to_domain_state(req.state), req.taskId, req.feedbackType)
    return {"C": updated.C, "tasks": [asdict(t) for t in updated.tasks]}


class ExtendRequest(BaseModel):
    state: AppStateIn
    taskId: str
    minutes: int


@app.post("/api/extend")
def api_extend(req: ExtendRequest):
    updated = apply_extension(to_domain_state(req.state), req.taskId, req.minutes)
    return {"tasks": [asdict(t) for t in updated.tasks]}


@app.post("/api/conflicts")
def api_conflicts(req: ConflictRequest):
    events = [WeeklyEvent(**ev.model_dump()) for ev in req.weeklyEvents]
    return {
        "conflicts": find_weekly_conflicts(
            events, req.days, req.start, req.end, req.excludeId
        )
    }


# ---------- Trợ lý AI ----------
class AiPlanRequest(BaseModel):
    context: dict
    question: Optional[str] = None


@app.post("/api/ai-plan")
def api_ai_plan(req: AiPlanRequest):
    try:
        return {"text": ask_assistant(req.context, req.question)}
    except RuntimeError as e:  # thiếu key
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Không gọi được AI: {e}")


# ---------- Nhắc nhở qua Gmail ----------
class ReminderRequest(BaseModel):
    to: str
    kind: Literal["test", "deadline"] = "deadline"
    taskName: Optional[str] = None
    start: Optional[str] = None
    end: Optional[str] = None
    minutesLeft: Optional[int] = None


@app.post("/api/send-reminder")
def api_send_reminder(req: ReminderRequest):
    if req.kind == "test":
        subject = "TASKRIS: email nhắc nhở hoạt động"
        body = "Chúc mừng! Bạn sẽ nhận nhắc nhở công việc sắp hết hạn qua địa chỉ email này."
    else:
        subject = f"TASKRIS: \"{req.taskName}\" sắp hết giờ"
        body = (
            f"Công việc \"{req.taskName}\" ({req.start}–{req.end}) đã qua 3/4 thời gian dự kiến"
            f", còn khoảng {req.minutesLeft} phút.\n\n"
            "Mở TASKRIS để chọn: gia hạn thêm thời gian hoặc hoàn thành đúng giờ."
        )
    try:
        send_email(req.to, subject, body)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Gửi email thất bại: {e}")
    return {"ok": True}
