# ZENX ULTRA — PROGRESS LOG
## Maintained by Claude | Updated: 2026-05-18

---

## [Phase D2 — P1 · AI Coach API Key Fix] — DONE 2026-05-18

### Vấn đề gặp phải
- AI Coach trả về `invalid x-api-key` liên tục dù đã set secret nhiều lần
- Firebase secret có tới 3 versions ENABLED cùng lúc, function có thể đọc version cũ
- Khi pipe key qua PowerShell `Get-Content | firebase secrets:set`, key bị duplicate thành 240 ký tự
- Key cũ (`sk-ant-api03-iSM...GAAA`) được tạo trên Anthropic Console nhưng **genuinely invalid** — Last used: Never, trả về 401 kể cả khi test local bằng Invoke-RestMethod

### Giải pháp đã chọn
1. Thêm debug logging vào `functions/index.js` để expose actual error từ Anthropic response
2. Xác nhận key invalid bằng Invoke-RestMethod trực tiếp từ local machine
3. Archive key cũ trên console.anthropic.com, tạo key mới `zenx-ultra-pro-2`
4. Set secret bằng `firebase functions:secrets:set` với prompt interactive (không dùng file/pipe)
5. Verify key mới bằng Invoke-RestMethod trước khi deploy → nhận response thành công

### Implementation Notes
- **File bị ảnh hưởng:** `functions/index.js`
- **Debug logging đã thêm:** log key length, prefix, HTTP status, raw response từ Anthropic
- **Secret version cuối:** version 6 (active), versions 1-5 đã destroyed
- **Model name đã sửa:** `claude-sonnet-4-20250514` → `claude-sonnet-4-5` (model string cũ không tồn tại)
- **Content-Length header** đã thêm vào request để tránh potential issues
- **PowerShell gotcha:** `<` redirect không hoạt động trong PowerShell; `Get-Content | pipe` duplicate key; chỉ dùng interactive prompt

### Edge Cases
- Key hợp lệ về format (`sk-ant-api03-...`, 107 ký tự) nhưng vẫn có thể invalid nếu tạo từ account chưa có billing hoặc key bị revoke
- Luôn verify key bằng direct API call trước khi set vào Firebase secret
- Firebase CLI tự động redeploy và destroy stale version khi confirm "Yes" trong prompt

### Lưu ý cho Phase tiếp theo
- Debug logging trong `functions/index.js` nên **giữ lại** cho production — giúp diagnose nhanh nếu key expire
- Model string Anthropic thay đổi thường xuyên — dùng `claude-haiku-4-5` hoặc `claude-sonnet-4-5` (không có date suffix)
- AI Coach hiện hoạt động ổn định, context load đúng (PROFILE + TRAINING + RACES pills đều active)
- Sẵn sàng cho P2 — Environment Engine
