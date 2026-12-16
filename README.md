# TASKRIS – Trợ lý lập lịch thông minh cho sinh viên

Web gồm 2 phần: **frontend** React + Vite (thư mục gốc) và **backend** Python FastAPI (`python_backend/`).
Backend lo hai việc cần bí mật: gọi **trợ lý AI (Qwen-27B của FIT-HCMUS)** và **gửi email nhắc nhở qua Gmail**.

## Kiến trúc
- **React (frontend)** chỉ lo giao diện và gửi dữ liệu lên backend.
- **Python (`python_backend/scheduler.py`)** chạy toàn bộ thuật toán: chấm điểm ưu tiên, xếp lịch vào khoảng trống, dời việc sang ngày mai, cập nhật hệ số C, kiểm tra trùng lịch, phát hiện việc đã qua 3/4 thời gian, gia hạn.
- Vì vậy **phải bật backend** thì web mới hiện lịch.

## 1. Cài đặt (làm 1 lần)

Cần: Node.js 18+, Python 3.10+.

```bash
# Frontend
npm install

# Backend
cd python_backend
python -m venv .venv
# Windows:  .venv\Scripts\activate        macOS/Linux:  source .venv/bin/activate
pip install -r requirements.txt
```

## 2. Tạo file `.env` chứa key (mỗi người tự làm trên máy mình)

Trong thư mục `python_backend/`:

1. Copy `.env.example` thành `.env` (Windows: `copy .env.example .env`).
2. Mở `.env` và điền:
   - `FITAI_API_KEY` = key API FIT của bạn (key hết hạn 31/12/2026).
   - `GMAIL_USER` = Gmail dùng để **gửi** nhắc nhở.
   - `GMAIL_APP_PASSWORD` = mật khẩu ứng dụng 16 ký tự (xem mục 4).

File `.env` đã nằm trong `.gitignore` nên **không** bị đẩy lên git. Không dán key vào code, README hay tin nhắn nhóm.

## 3. Chạy (mở 2 cửa sổ terminal)

```bash
# Terminal 1 – backend (trong python_backend/, đã bật .venv)
uvicorn main:app --reload --port 8000

# Terminal 2 – frontend (ở thư mục gốc)
npm run dev
```

Mở http://localhost:3000. Kiểm tra backend: http://localhost:8000/api/health

## 4. Lấy mật khẩu ứng dụng Gmail

1. Vào myaccount.google.com → **Bảo mật** → bật **Xác minh 2 bước**.
2. Tìm **Mật khẩu ứng dụng** (App passwords) → tạo cái mới, đặt tên "TASKRIS".
3. Copy chuỗi 16 ký tự vào `GMAIL_APP_PASSWORD`.

Nên dùng Gmail cá nhân `@gmail.com`. Tài khoản email của trường (Google Workspace) thường bị chặn tính năng này.

## 5. Cách dùng 3 tính năng mới

- **Trợ lý AI:** tab *Tổng kết* → (có thể gõ câu hỏi) → bấm *Phân tích & Đề xuất lịch ngày mai bằng AI*. Nếu backend hoặc AI lỗi, app tự dùng gợi ý theo quy tắc cũ.
- **Nhắc qua email:** tab *Thiết lập* → *Nhắc nhở qua email* → nhập email nhận, bấm *Gửi thử*, rồi bật.
- **Báo sắp hết giờ:** khi giờ hiện tại đã qua 3/4 khung giờ của một việc, app hiện hộp thoại *Gia hạn 15/30 phút* hoặc *Tôi sẽ xong đúng giờ* (và gửi email nếu đã bật). Để thử nhanh, ở tab *Hôm nay* dùng ô *Hoặc chọn giờ bất kỳ* (vd việc 08:00–09:30 thì chọn 09:15).

## Lưu ý
- Hiện chỉ gửi email khi trang web đang mở (giờ lấy từ đồng hồ giả lập của app).
- Deploy: đặt `VITE_API_BASE` (frontend) và `ALLOWED_ORIGINS` (backend) trỏ đúng địa chỉ của nhau.
