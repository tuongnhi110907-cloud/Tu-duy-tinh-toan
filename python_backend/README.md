# TASKRIS Python Backend

FastAPI: logic lập lịch, trợ lý AI (Qwen-27B qua API chuẩn OpenAI của FIT-HCMUS) và gửi email nhắc nhở.
Hướng dẫn cài đặt và tạo `.env`: xem `README.md` ở thư mục gốc.

```bash
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Endpoint:
- `GET  /api/health`
- `POST /api/schedule` – xếp lịch 3 tầng, kèm `dueSoon` (việc đã qua 3/4 thời gian)
- `POST /api/infer-task` – suy luận thông số công việc từ tên
- `POST /api/feedback` – cập nhật hệ số C sau phản hồi
- `POST /api/extend` – gia hạn thời gian một việc
- `POST /api/conflicts` – kiểm tra trùng lịch cố định hằng tuần
- `POST /api/ai-plan` – hỏi trợ lý AI (cần `FITAI_API_KEY`)
- `POST /api/send-reminder` – gửi email nhắc nhở (cần `GMAIL_USER`, `GMAIL_APP_PASSWORD`)
