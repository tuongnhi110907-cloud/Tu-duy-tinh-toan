from __future__ import annotations

import math
from datetime import date, timedelta
from typing import Any


def round_half_up(x: float) -> int:
    return int(math.floor(x + 0.5))


def mins_to_time(mins: int) -> str:
    clamped = max(0, min(23 * 60 + 59, int(mins)))
    h = clamped // 60
    m = clamped % 60
    return f"{h:02d}:{m:02d}"


def time_to_mins(time_str: str) -> int:
    parts = time_str.split(":")
    if len(parts) != 2:
        return 0
    try:
        h = int(parts[0])
        m = int(parts[1])
    except ValueError:
        return 0
    return h * 60 + m


def get_fallback_date_for_weekday(day: int) -> str:
    today = date.today()
    # JS getDay(): 0 = Sunday, 1 = Monday ... 6 = Saturday
    # Python weekday(): 0 = Monday ... 6 = Sunday -> (py_wd + 1) % 7 == js_day
    for offset in range(-2, 5):
        d = today + timedelta(days=offset)
        js_day = (d.weekday() + 1) % 7
        if js_day == day:
            return d.strftime("%Y-%m-%d")
    return today.strftime("%Y-%m-%d")


def infer_task_attributes(name: str) -> dict[str, int]:
    lower = name.lower()
    if "lab" in lower or "code" in lower or "lập trình" in lower:
        return {"D": 90, "I": 5, "E": 5, "U": 4}
    if "báo cáo" in lower or "đồ án" in lower or "thi" in lower:
        return {"D": 90, "I": 5, "E": 4, "U": 4}
    if "toán" in lower or "ôn" in lower:
        return {"D": 60, "I": 4, "E": 5, "U": 3}
    if "email" in lower or "đọc" in lower:
        return {"D": 30, "I": 2, "E": 1, "U": 2}
    return {"D": 30, "I": 3, "E": 2, "U": 2}


def calc_priority(task: dict[str, Any], penalty: int = 0) -> float:
    effective_e = min(5, int(task.get("E", 2)) + penalty)
    score = (
        0.4 * float(task.get("I", 3))
        + 0.45 * float(task.get("U", 2))
        + 0.15 * (6 - effective_e)
    )
    if task.get("overdue"):
        score += 2.0
    return round(score, 2)


def get_active_fixed_events_for_day(
    weekly_events: list[dict[str, Any]],
    one_off_events: list[dict[str, Any]],
    cancelled_keys: list[str],
    day: int,
) -> list[dict[str, Any]]:
    cancel_set = set(cancelled_keys)
    result: list[dict[str, Any]] = []

    for ev in weekly_events:
        if ev.get("enabled") and day in (ev.get("days") or []):
            ev_id = str(ev.get("id", ""))
            result.append(
                {
                    "id": ev_id,
                    "name": ev.get("name", ""),
                    "start": int(ev.get("start", 0)),
                    "end": int(ev.get("end", 0)),
                    "location": ev.get("location") or "",
                    "cancelled": f"{day}:{ev_id}" in cancel_set,
                    "source": "weekly",
                }
            )

    for ev in one_off_events:
        if ev.get("day") == day:
            ev_id = str(ev.get("id", ""))
            result.append(
                {
                    "id": ev_id,
                    "name": ev.get("name", ""),
                    "start": int(ev.get("start", 0)),
                    "end": int(ev.get("end", 0)),
                    "location": ev.get("location") or "",
                    "cancelled": f"{day}:{ev_id}" in cancel_set,
                    "source": "oneoff",
                }
            )

    result.sort(key=lambda item: item["start"])
    return result


def find_due_soon(
    timeline: list[dict[str, Any]],
    sim_time: str,
    handled_keys: list[str],
) -> dict[str, Any] | None:
    now = time_to_mins(sim_time)
    handled_set = set(handled_keys)

    for item in timeline:
        if item.get("type") != "task":
            continue
        start = int(item.get("scheduledStart") or 0)
        end = int(item.get("scheduledEnd") or 0)
        threshold = start + (end - start) * 0.75
        if threshold <= now < end and f"{item.get('id')}:{end}" not in handled_set:
            return {
                "taskId": item.get("id"),
                "name": item.get("name"),
                "start": mins_to_time(start),
                "end": mins_to_time(end),
                "endMins": end,
                "minutesLeft": end - now,
            }
    return None


def _is_valid_date_str(val: Any) -> bool:
    if not isinstance(val, str) or len(val) != 10:
        return False
    parts = val.split("-")
    return len(parts) == 3 and all(p.isdigit() for p in parts)


def compute_schedule(
    state: dict[str, Any], handled_keys: list[str] | None = None
) -> dict[str, Any]:
    handled = handled_keys or []
    selected_day = int(state.get("selectedDay", 3))
    sim_time = str(state.get("simTime", "10:45"))
    c_val = float(state.get("C", 1.0))
    energy_gate_enabled = bool(state.get("energyGateEnabled", True))

    all_fixed = get_active_fixed_events_for_day(
        state.get("weeklyEvents") or [],
        state.get("oneOffEvents") or [],
        state.get("cancelledKeys") or [],
        selected_day,
    )
    active_fixed = [f for f in all_fixed if not f["cancelled"]]

    raw_selected_date = state.get("selectedDate")
    selected_date = (
        raw_selected_date
        if _is_valid_date_str(raw_selected_date)
        else get_fallback_date_for_weekday(selected_day)
    )
    current_iso = f"{selected_date}T{sim_time}"

    pending_tasks: list[dict[str, Any]] = []
    prev_heavy = False

    for task in state.get("tasks") or []:
        if task.get("done"):
            continue
        start_at = task.get("startAt")
        if isinstance(start_at, str) and len(start_at) >= 10:
            if start_at[:10] > selected_date:
                continue

        due_at = task.get("dueAt")
        is_due_overdue = bool(
            isinstance(due_at, str) and len(due_at) >= 16 and due_at < current_iso
        )
        effective_overdue = bool(task.get("overdue") or is_due_overdue)

        task_e = int(task.get("E", 2))
        penalty = 1 if (prev_heavy and task_e >= 4) else 0
        p_score = calc_priority({**task, "overdue": effective_overdue}, penalty)
        real_d = max(30, round_half_up((float(task.get("D", 30)) * c_val) / 15.0) * 15)
        prev_heavy = task_e >= 4

        pending_tasks.append(
            {
                **task,
                "overdue": effective_overdue,
                "P": p_score,
                "realD": real_d,
                "status": "deferred",
            }
        )

    pending_tasks.sort(key=lambda t: t["P"], reverse=True)

    # Free slots between 08:00 (480m) and 22:30 (1350m)
    cursor = 8 * 60
    day_end = 22 * 60 + 30
    free_slots: list[dict[str, int]] = []

    for f in active_fixed:
        if f["start"] > cursor:
            free_slots.append({"start": cursor, "end": min(f["start"], day_end)})
        cursor = max(cursor, f["end"])
    if cursor < day_end:
        free_slots.append({"start": cursor, "end": day_end})

    scheduled_timeline: list[dict[str, Any]] = [
        {"type": "fixed", **f} for f in active_fixed
    ]
    deferred_tasks: list[dict[str, Any]] = []

    for task in pending_tasks:
        min_start_mins = 0
        start_at = task.get("startAt")
        if (
            isinstance(start_at, str)
            and len(start_at) >= 16
            and start_at[:10] == selected_date
        ):
            min_start_mins = time_to_mins(start_at[11:16])

        placed = False
        for idx, slot in enumerate(free_slots):
            effective_start = max(slot["start"], min_start_mins)
            if energy_gate_enabled and effective_start >= 21 * 60 and int(task.get("E", 2)) >= 4:
                continue
            if slot["end"] - effective_start >= task["realD"]:
                task["scheduledStart"] = effective_start
                task["scheduledEnd"] = effective_start + task["realD"]
                task["status"] = "scheduled"
                scheduled_timeline.append({"type": "task", **task})

                if effective_start > slot["start"]:
                    original_end = slot["end"]
                    slot["end"] = effective_start
                    if original_end > effective_start + task["realD"]:
                        free_slots.insert(
                            idx + 1,
                            {
                                "start": effective_start + task["realD"],
                                "end": original_end,
                            },
                        )
                else:
                    slot["start"] += task["realD"]

                placed = True
                break

        if not placed:
            task["status"] = "deferred"
            deferred_tasks.append(task)

    scheduled_timeline.sort(
        key=lambda item: (
            item["start"]
            if item["type"] == "fixed"
            else int(item.get("scheduledStart") or 0)
        )
    )

    total_deferred_mins = sum(int(t["realD"]) for t in deferred_tasks)
    free_minutes_left = sum(max(0, s["end"] - s["start"]) for s in free_slots)

    return {
        "dueSoon": find_due_soon(scheduled_timeline, sim_time, handled),
        "fixedForDay": all_fixed,
        "scheduledTimeline": scheduled_timeline,
        "deferredTasks": deferred_tasks,
        "pendingTasks": pending_tasks,
        "totalDeferredMins": total_deferred_mins,
        "freeMinutesLeft": free_minutes_left,
    }


def apply_extension(
    state: dict[str, Any], task_id: str, minutes: int
) -> dict[str, Any]:
    c_val = float(state.get("C", 1.0)) or 1.0
    tasks: list[dict[str, Any]] = []
    for task in state.get("tasks") or []:
        if task.get("id") == task_id:
            tasks.append(
                {
                    **task,
                    "D": int(task.get("D", 30)) + round_half_up(minutes / c_val),
                }
            )
        else:
            tasks.append(task)
    return {"tasks": tasks}


def apply_feedback(
    state: dict[str, Any], task_id: str, feedback_type: str
) -> dict[str, Any]:
    selected_day = int(state.get("selectedDay", 3))
    raw_selected_date = state.get("selectedDate")
    completed_date = (
        raw_selected_date
        if _is_valid_date_str(raw_selected_date)
        else get_fallback_date_for_weekday(selected_day)
    )

    tasks: list[dict[str, Any]] = []
    for task in state.get("tasks") or []:
        if task.get("id") != task_id:
            tasks.append(task)
            continue
        if feedback_type in ("exact", "early"):
            tasks.append(
                {
                    **task,
                    "done": True,
                    "completedDay": selected_day,
                    "completedDate": completed_date,
                }
            )
        elif feedback_type == "late":
            tasks.append(
                {
                    **task,
                    "D": int(task.get("D", 30)) + 30,
                    "overdue": False,
                }
            )
        else:
            tasks.append(task)

    c_val = float(state.get("C", 1.0))
    next_c = c_val
    if feedback_type == "early":
        next_c = max(0.5, round(c_val * 0.9, 2))
    elif feedback_type == "late":
        next_c = min(2.5, round(c_val * 1.25, 2))

    return {"C": next_c, "tasks": tasks}


def find_weekly_conflicts(
    weekly_events: list[dict[str, Any]],
    days: list[int],
    start: int,
    end: int,
    exclude_id: str | None = None,
) -> list[dict[str, Any]]:
    conflicts: list[dict[str, Any]] = []
    for day in days:
        for ev in weekly_events:
            if not ev.get("enabled") or ev.get("id") == exclude_id:
                continue
            if day not in (ev.get("days") or []):
                continue
            ev_start = int(ev.get("start", 0))
            ev_end = int(ev.get("end", 0))
            if start < ev_end and end > ev_start:
                conflicts.append(
                    {
                        "day": day,
                        "eventName": ev.get("name", ""),
                        "start": ev_start,
                        "end": ev_end,
                    }
                )
    return conflicts
