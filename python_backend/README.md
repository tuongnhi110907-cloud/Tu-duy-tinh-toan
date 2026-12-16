# TASKRIS Python Backend

Thư mục này chứa phần xử lý logic lập lịch của TASKRIS viết bằng Python + FastAPI, dùng chung cấu trúc dữ liệu với giao diện React hiện tại.

## Chạy thử trên máy cá nhân

```bash
cd python_backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Các endpoint chính:
- `POST /api/schedule` — Xếp lịch 3 tầng (lịch cố định tuần + đột xuất + hàng đợi ưu tiên + Energy-Gate 21:00)
- `POST /api/infer-task` — Suy luận thông số công việc từ tên
- `POST /api/feedback` — Cập nhật hệ số cá nhân `C` và dồn lịch sau micro-feedback
- `POST /api/conflicts` — Kiểm tra trùng khung giờ lịch cố định hằng tuần
