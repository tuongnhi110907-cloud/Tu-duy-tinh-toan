"""Gửi email nhắc nhở qua SMTP của Gmail (dùng App Password, không dùng mật khẩu thật)."""
import os
import re
import smtplib
import time
from collections import defaultdict, deque
from email.mime.text import MIMEText

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MAX_PER_HOUR = 20  # chống lạm dụng: tối đa 20 mail/giờ cho mỗi người nhận
_sent: dict = defaultdict(deque)


def send_email(to: str, subject: str, body: str) -> None:
    user = os.environ.get("GMAIL_USER", "").strip()
    password = os.environ.get("GMAIL_APP_PASSWORD", "").replace(" ", "")
    if not user or not password:
        raise RuntimeError("Chưa cấu hình GMAIL_USER / GMAIL_APP_PASSWORD trong python_backend/.env")
    if not EMAIL_RE.match(to):
        raise ValueError("Địa chỉ email không hợp lệ")

    now = time.time()
    q = _sent[to.lower()]
    while q and now - q[0] > 3600:
        q.popleft()
    if len(q) >= MAX_PER_HOUR:
        raise ValueError("Đã gửi quá nhiều email cho địa chỉ này, thử lại sau 1 giờ")

    msg = MIMEText(body, "plain", "utf-8")
    msg["Subject"] = subject
    msg["From"] = f"TASKRIS <{user}>"
    msg["To"] = to
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=20) as server:
        server.login(user, password)
        server.send_message(msg)
    q.append(now)
