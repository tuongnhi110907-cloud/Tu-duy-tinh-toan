"""Trợ lý AI xếp lịch: gọi Qwen-27B của FIT-HCMUS qua giao diện chuẩn OpenAI."""
import os
import re
from typing import Optional

from openai import OpenAI

SYSTEM_PROMPT = (
    "Bạn là trợ lý xếp lịch cho sinh viên trong ứng dụng TASKRIS. "
    "Dựa trên dữ liệu lịch được cung cấp, hãy trả lời bằng tiếng Việt, ngắn gọn "
    "(tối đa 5 ý, mỗi ý một dòng bắt đầu bằng '- '), cụ thể, nêu rõ tên việc và giờ gợi ý. "
    "Quy tắc: không xếp việc nặng (E>=4) sau 21:00; việc phụ thuộc thứ tự phải làm trước/sau đúng; "
    "nếu việc dời sang ngày mai vượt ngưỡng cảnh báo thì gợi ý hủy việc ít quan trọng nhất. "
    "Không bịa thêm việc không có trong dữ liệu."
)


def _client() -> OpenAI:
    api_key = os.environ.get("FITAI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("Chưa cấu hình FITAI_API_KEY trong file python_backend/.env")
    return OpenAI(
        base_url=os.environ.get("FITAI_BASE_URL", "https://api-fit.hcmus.edu.vn/v1"),
        api_key=api_key,
        timeout=45.0,
    )


def build_context(data: dict) -> str:
    lines = [
        f"Giờ hiện tại: {data.get('simTime')}, ngày: {data.get('dayLabel')}",
        f"Hệ số cá nhân C = {data.get('C')}, ngưỡng cảnh báo quá tải = {data.get('debtLimit')} phút",
        "Lịch cố định hôm nay:",
    ]
    fixed = data.get("fixed") or []
    lines += [f"- {f['name']} {f['start']}-{f['end']}" for f in fixed] or ["- (không có)"]
    lines.append("Việc đã xếp hôm nay:")
    sched = data.get("scheduled") or []
    lines += [
        f"- {t['name']} {t['start']}-{t['end']} (I={t['I']}, U={t['U']}, E={t['E']})"
        for t in sched
    ] or ["- (không có)"]
    lines.append("Việc bị dời sang ngày mai:")
    deferred = data.get("deferred") or []
    lines += [f"- {t['name']} ({t['mins']} phút, I={t['I']}, U={t['U']}, E={t['E']})" for t in deferred] or ["- (không có)"]
    lines.append(f"Đã hoàn thành: {data.get('doneCount', 0)}/{data.get('totalCount', 0)} việc")
    return "\n".join(lines)


def ask_assistant(data: dict, question: Optional[str] = None) -> str:
    user_msg = build_context(data) + "\n\n"
    user_msg += (
        f"Câu hỏi của người dùng: {question.strip()}"
        if question and question.strip()
        else "Hãy phân tích và đề xuất kế hoạch cho ngày mai."
    )
    resp = _client().chat.completions.create(
        model=os.environ.get("FITAI_MODEL", "Qwen-27B"),
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_msg},
        ],
        temperature=0.4,
        max_tokens=700,
    )
    text = resp.choices[0].message.content or ""
    # Một số model suy luận in ra khối <think>...</think>, bỏ đi trước khi hiển thị
    return re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL).strip()
