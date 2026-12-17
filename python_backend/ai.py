from __future__ import annotations

import os
import re
from typing import Any

import httpx

SYSTEM_PROMPT = (
    "Bạn là trợ lý xếp lịch cho sinh viên trong ứng dụng TASKRIS. "
    "Dựa trên dữ liệu lịch được cung cấp, hãy trả lời bằng tiếng Việt, ngắn gọn "
    "(tối đa 5 ý, mỗi ý một dòng bắt đầu bằng '- '), cụ thể, nêu rõ tên việc và giờ gợi ý. "
    "Quy tắc: không xếp việc nặng (E>=4) sau 21:00; việc phụ thuộc thứ tự phải làm trước/sau đúng; "
    "nếu việc dời sang ngày mai vượt ngưỡng cảnh báo thì gợi ý hủy việc ít quan trọng nhất. "
    "Không bịa thêm việc không có trong dữ liệu."
)


class AiConfigError(Exception):
    status = 503


def build_context(data: dict[str, Any]) -> str:
    lines: list[str] = [
        f"Giờ hiện tại: {data.get('simTime')}, ngày: {data.get('dayLabel')}",
        f"Hệ số cá nhân C = {data.get('C')}, ngưỡng cảnh báo quá tải = {data.get('debtLimit')} phút",
        "Lịch cố định hôm nay:",
    ]
    fixed = data.get("fixed") or []
    lines.extend(
        [f"- {f['name']} {f['start']}-{f['end']}" for f in fixed]
        if fixed
        else ["- (không có)"]
    )

    lines.append("Việc đã xếp hôm nay:")
    sched = data.get("scheduled") or []
    lines.extend(
        [
            f"- {t['name']} {t['start']}-{t['end']} (I={t['I']}, U={t['U']}, E={t['E']})"
            for t in sched
        ]
        if sched
        else ["- (không có)"]
    )

    lines.append("Việc bị dời sang ngày mai:")
    deferred = data.get("deferred") or []
    lines.extend(
        [
            f"- {t['name']} ({t['mins']} phút, I={t['I']}, U={t['U']}, E={t['E']})"
            for t in deferred
        ]
        if deferred
        else ["- (không có)"]
    )

    lines.append(
        f"Đã hoàn thành: {data.get('doneCount', 0)}/{data.get('totalCount', 0)} việc"
    )
    return "\n".join(lines)


async def ask_assistant(data: dict[str, Any], question: str | None = None) -> str:
    api_key = os.getenv("FITAI_API_KEY", "").strip()
    if not api_key:
        raise AiConfigError("Chưa cấu hình FITAI_API_KEY trong biến môi trường (.env)")

    base_url = (
        os.getenv("FITAI_BASE_URL") or "https://api-fit.hcmus.edu.vn/v1"
    ).rstrip("/")
    model = os.getenv("FITAI_MODEL") or "Qwen-27B"

    q = (question or "").strip()
    user_msg = (
        build_context(data)
        + "\n\n"
        + (
            f"Câu hỏi của người dùng: {q}"
            if q
            else "Hãy phân tích và đề xuất kế hoạch cho ngày mai."
        )
    )

    async with httpx.AsyncClient(timeout=45.0) as client:
        resp = await client.post(
            f"{base_url}/chat/completions",
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
            },
            json={
                "model": model,
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": user_msg},
                ],
                "temperature": 0.4,
                "max_tokens": 700,
            },
        )

    if resp.status_code >= 400:
        err_text = resp.text[:200] if resp.text else ""
        detail = f": {err_text}" if err_text else ""
        raise RuntimeError(f"HTTP {resp.status_code}{detail}")

    payload = resp.json()
    text = (
        payload.get("choices", [{}])[0]
        .get("message", {})
        .get("content", "")
        or ""
    )
    return re.sub(r"<think>[\s\S]*?</think>", "", text).strip()
