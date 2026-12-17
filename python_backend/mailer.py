from __future__ import annotations

import os
import re
import smtplib
import ssl
import time
from email.message import EmailMessage

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MAX_PER_HOUR = 20
_sent_log: dict[str, list[float]] = {}


class MailConfigError(Exception):
    status = 503


class MailValidationError(Exception):
    status = 400


def send_email(to: str, subject: str, body: str) -> None:
    user = os.getenv("GMAIL_USER", "").strip()
    password = re.sub(r"\s+", "", os.getenv("GMAIL_APP_PASSWORD", ""))
    if not user or not password:
        raise MailConfigError(
            "Chưa cấu hình GMAIL_USER / GMAIL_APP_PASSWORD trong biến môi trường (.env)"
        )
    if not EMAIL_RE.match(to):
        raise MailValidationError("Địa chỉ email không hợp lệ")

    now = time.time()
    key = to.lower()
    recent = [ts for ts in _sent_log.get(key, []) if now - ts <= 3600.0]
    if len(recent) >= MAX_PER_HOUR:
        raise MailValidationError(
            "Đã gửi quá nhiều email cho địa chỉ này, thử lại sau 1 giờ"
        )

    msg = EmailMessage()
    msg["From"] = f"TASKRIS <{user}>"
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)

    context = ssl.create_default_context()
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=20, context=context) as server:
        server.login(user, password)
        server.send_message(msg)

    recent.append(now)
    _sent_log[key] = recent
