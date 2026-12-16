from __future__ import annotations

import math
from dataclasses import dataclass, field, asdict
from typing import Dict, List, Literal, Optional

Weekday = int  # 0=Sun, 1=Mon, ..., 6=Sat
FeedbackType = Literal["exact", "early", "late"]


@dataclass
class Task:
    id: str
    name: str
    D: int = 30
    I: int = 3
    U: int = 2
    E: int = 2
    overdue: bool = False
    done: bool = False


@dataclass
class WeeklyEvent:
    id: str
    name: str
    days: List[Weekday]
    start: int
    end: int
    location: str = ""
    enabled: bool = True


@dataclass
class OneOffEvent:
    id: str
    name: str
    day: Weekday
    start: int
    end: int
    location: str = ""


@dataclass
class AppState:
    sim_time: str = "10:45"
    selected_day: Weekday = 3
    C: float = 1.0
    initial_C: float = 1.0
    debt_limit: int = 120
    energy_gate_enabled: bool = True
    sound_enabled: bool = True
    weekly_events: List[WeeklyEvent] = field(default_factory=list)
    one_off_events: List[OneOffEvent] = field(default_factory=list)
    cancelled_keys: List[str] = field(default_factory=list)
    tasks: List[Task] = field(default_factory=list)


def round_half_up(x: float) -> int:
    """Làm tròn .5 lên (2.5 -> 3). round() của Python làm tròn về số chẵn (2.5 -> 2) nên không dùng."""
    return math.floor(x + 0.5)


def mins_to_time(mins: int) -> str:
    clamped = max(0, min(23 * 60 + 59, mins))
    h, m = divmod(clamped, 60)
    return f"{h:02d}:{m:02d}"


def time_to_mins(time_str: str) -> int:
    parts = time_str.split(":")
    if len(parts) != 2:
        return 0
    return int(parts[0]) * 60 + int(parts[1])


def infer_task_attributes(name: str) -> Dict[str, int]:
    lower = name.lower()
    if any(k in lower for k in ("lab", "code", "lập trình")):
        return {"D": 90, "I": 5, "E": 5, "U": 4}
    if any(k in lower for k in ("báo cáo", "đồ án", "thi")):
        return {"D": 90, "I": 5, "E": 4, "U": 4}
    if any(k in lower for k in ("toán", "ôn")):
        return {"D": 60, "I": 4, "E": 5, "U": 3}
    if any(k in lower for k in ("email", "đọc")):
        return {"D": 30, "I": 2, "E": 1, "U": 2}
    return {"D": 30, "I": 3, "E": 2, "U": 2}


def calc_priority(task: Task, penalty: int = 0) -> float:
    effective_e = min(5, task.E + penalty)
    score = 0.40 * task.I + 0.45 * task.U + 0.15 * (6 - effective_e)
    if task.overdue:
        score += 2.0
    return round(score, 2)


def get_active_fixed_events_for_day(
    weekly_events: List[WeeklyEvent],
    one_off_events: List[OneOffEvent],
    cancelled_keys: List[str],
    day: Weekday,
) -> List[Dict]:
    cancel_set = set(cancelled_keys)
    result: List[Dict] = []

    for ev in weekly_events:
        if ev.enabled and day in ev.days:
            result.append(
                {
                    "id": ev.id,
                    "name": ev.name,
                    "start": ev.start,
                    "end": ev.end,
                    "location": ev.location,
                    "cancelled": f"{day}:{ev.id}" in cancel_set,
                    "source": "weekly",
                }
            )

    for ev in one_off_events:
        if ev.day == day:
            result.append(
                {
                    "id": ev.id,
                    "name": ev.name,
                    "start": ev.start,
                    "end": ev.end,
                    "location": ev.location,
                    "cancelled": f"{day}:{ev.id}" in cancel_set,
                    "source": "oneoff",
                }
            )

    result.sort(key=lambda item: item["start"])
    return result


def compute_schedule(state: AppState, handled_keys: Optional[List[str]] = None) -> Dict:
    all_fixed = get_active_fixed_events_for_day(
        state.weekly_events,
        state.one_off_events,
        state.cancelled_keys,
        state.selected_day,
    )
    active_fixed = [f for f in all_fixed if not f["cancelled"]]

    pending_tasks = []
    prev_heavy = False
    for task in state.tasks:
        if task.done:
            continue
        penalty = 1 if (prev_heavy and task.E >= 4) else 0
        p_score = calc_priority(task, penalty)
        real_d = max(30, round_half_up((task.D * state.C) / 15) * 15)
        prev_heavy = task.E >= 4
        pending_tasks.append(
            {
                **asdict(task),
                "P": p_score,
                "realD": real_d,
                "status": "deferred",
            }
        )

    pending_tasks.sort(key=lambda t: t["P"], reverse=True)

    # Free slots between 08:00 (480m) and 22:30 (1350m)
    cursor = 8 * 60
    day_end = 22 * 60 + 30
    free_slots: List[Dict[str, int]] = []

    for f in active_fixed:
        if f["start"] > cursor:
            free_slots.append({"start": cursor, "end": min(f["start"], day_end)})
        cursor = max(cursor, f["end"])
    if cursor < day_end:
        free_slots.append({"start": cursor, "end": day_end})

    scheduled_timeline: List[Dict] = [
        {"type": "fixed", **f} for f in active_fixed
    ]
    deferred_tasks: List[Dict] = []

    for task in pending_tasks:
        placed = False
        for slot in free_slots:
            if state.energy_gate_enabled and slot["start"] >= 21 * 60 and task["E"] >= 4:
                continue
            if slot["end"] - slot["start"] >= task["realD"]:
                task["scheduledStart"] = slot["start"]
                task["scheduledEnd"] = slot["start"] + task["realD"]
                task["status"] = "scheduled"
                scheduled_timeline.append({"type": "task", **task})
                slot["start"] += task["realD"]
                placed = True
                break
        if not placed:
            task["status"] = "deferred"
            deferred_tasks.append(task)

    scheduled_timeline.sort(
        key=lambda item: item["start"]
        if item["type"] == "fixed"
        else item.get("scheduledStart", 0)
    )

    total_deferred_mins = sum(t["realD"] for t in deferred_tasks)
    free_minutes_left = sum(max(0, s["end"] - s["start"]) for s in free_slots)

    return {
        "dueSoon": find_due_soon(scheduled_timeline, state.sim_time, handled_keys or []),
        "fixedForDay": all_fixed,
        "scheduledTimeline": scheduled_timeline,
        "deferredTasks": deferred_tasks,
        "pendingTasks": pending_tasks,
        "totalDeferredMins": total_deferred_mins,
        "freeMinutesLeft": free_minutes_left,
    }


def find_due_soon(timeline: List[Dict], sim_time: str, handled_keys: List[str]) -> Optional[Dict]:
    """Tìm việc đã qua 3/4 khung giờ được xếp nhưng chưa hết giờ (để hỏi gia hạn).

    Mốc nhắc = start + 0.75 * (end - start). Chỉ nhắc trong khoảng [mốc, end).
    Khóa "id:end" đã xử lý (người dùng chọn gia hạn / xong đúng giờ) thì bỏ qua.
    """
    now = time_to_mins(sim_time)
    for item in timeline:
        if item["type"] != "task":
            continue
        start, end = item["scheduledStart"], item["scheduledEnd"]
        threshold = start + (end - start) * 0.75
        if threshold <= now < end and f"{item['id']}:{end}" not in handled_keys:
            return {
                "taskId": item["id"],
                "name": item["name"],
                "start": mins_to_time(start),
                "end": mins_to_time(end),
                "endMins": end,
                "minutesLeft": end - now,
            }
    return None


def apply_extension(state: AppState, task_id: str, minutes: int) -> AppState:
    """Gia hạn một việc thêm `minutes` phút thực tế.

    Thời lượng thực = D x C nên cộng minutes / C vào D để lịch dời đúng số phút đã gia hạn.
    """
    for task in state.tasks:
        if task.id == task_id:
            task.D += round_half_up(minutes / state.C)
            break
    return state


def apply_feedback(state: AppState, task_id: str, feedback_type: FeedbackType) -> AppState:
    for task in state.tasks:
        if task.id == task_id:
            if feedback_type in ("exact", "early"):
                task.done = True
            elif feedback_type == "late":
                task.D += 30
                task.overdue = False
            break

    if feedback_type == "early":
        state.C = max(0.5, round(state.C * 0.9, 2))
    elif feedback_type == "late":
        state.C = min(2.5, round(state.C * 1.25, 2))

    return state


def find_weekly_conflicts(
    weekly_events: List[WeeklyEvent],
    days: List[Weekday],
    start: int,
    end: int,
    exclude_id: Optional[str] = None,
) -> List[Dict]:
    conflicts: List[Dict] = []
    for day in days:
        for ev in weekly_events:
            if not ev.enabled or ev.id == exclude_id:
                continue
            if day not in ev.days:
                continue
            if start < ev.end and end > ev.start:
                conflicts.append(
                    {
                        "day": day,
                        "eventName": ev.name,
                        "start": ev.start,
                        "end": ev.end,
                    }
                )
    return conflicts
