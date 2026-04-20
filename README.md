# ♠ Poker Assistant — Preflop Vision Analyzer

App hỗ trợ chơi poker online: chụp ảnh bàn chơi, phân tích preflop bằng AI.

## Tính năng

- 📷 **Chụp ảnh hoặc upload** screenshot bàn chơi → AI đọc bài và phân tích
- ✏ **Nhập thủ công** 2 bài trên tay để phân tích nhanh
- 🎯 **Sơ đồ bàn** trực quan, hiển thị vị trí từng người
- 📋 **Lịch sử** lưu các ván đã phân tích
- 🧠 **Powered by Claude AI** — GTO analysis, range đọc đối thủ, khuyến nghị bet sizing

---

## Deploy lên GitHub Pages (5 phút)

### Bước 1: Tạo repo
1. Vào [github.com](https://github.com) → **New repository**
2. Đặt tên: `poker-assistant` (hoặc tên bất kỳ)
3. Chọn **Public**
4. Bấm **Create repository**

### Bước 2: Upload files
Có 2 cách:

**Cách A — Kéo thả (dễ nhất):**
1. Mở repo vừa tạo trên GitHub
2. Bấm **uploading an existing file**
3. Kéo thả 3 files: `index.html`, `style.css`, `app.js` vào
4. Bấm **Commit changes**

**Cách B — Dùng Git:**
```bash
git init
git add .
git commit -m "init poker assistant"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/poker-assistant.git
git push -u origin main
```

### Bước 3: Bật GitHub Pages
1. Vào repo → **Settings** → **Pages** (menu bên trái)
2. Source: chọn **Deploy from a branch**
3. Branch: chọn **main** / **(root)**
4. Bấm **Save**
5. Chờ ~2 phút → link app xuất hiện: `https://YOUR_USERNAME.github.io/poker-assistant`

---

## Cách dùng

1. Mở app → bấm **⚙ Cài đặt**
2. Nhập **Anthropic API key** (lấy tại [console.anthropic.com](https://console.anthropic.com))
3. Bấm **Lưu**

### Tab Chụp & Phân tích:
- Bấm **Mở Camera** để dùng camera điện thoại/máy tính
- Hoặc **Upload ảnh** screenshot bàn chơi từ N8
- Điền thông tin: vị trí, stack, action trước
- Bấm **Phân tích Preflop** → AI sẽ đọc bài và đưa khuyến nghị

### Tab Nhập thủ công:
- Bấm 2 ô bài để chọn rank + suit
- Điền tình huống
- Bấm phân tích

---

## Files
```
poker-assistant/
├── index.html   — Giao diện chính
├── style.css    — Styling (dark theme)
├── app.js       — Logic + API calls
└── README.md    — Hướng dẫn này
```

## Lưu ý bảo mật
- API key chỉ lưu trong `localStorage` của trình duyệt bạn, không gửi đi đâu khác
- Không commit API key vào code
- App chạy hoàn toàn client-side, không có backend
