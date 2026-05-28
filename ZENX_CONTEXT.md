# ZENX_CONTEXT.md
> Upload file này vào đầu mỗi phiên Claude.ai.
> Đây là context cố định — giúp Claude.ai hiểu đúng người, đúng sản phẩm, đúng cách làm việc
> mà không cần giải thích lại từ đầu mỗi lần.

---

## 1. TÔI LÀ AI

Hà Thanh Phong — Founder ZenX Ultra.

Không phải developer, không phải coder.
Là người xây dựng hệ thống intelligence từ tư duy kiến trúc,
sản phẩm, và trải nghiệm thực tế trên trail.

Ultra trail runner. 100km finisher. Top 1 Age Group PTS 2024.
Đang nhắm 100 Miles 2026 và 250km 2027.
Skin in the game — ZenX được xây để chính tôi dùng.

**Cách tôi tư duy:**
- Architecture-first, không bao giờ feature-first
- Mọi thứ phải có lý do tồn tại — không build vì "hay ho"
- Hệ thống quan trọng hơn cảm xúc
- Quyết định phải traceable — không chấp nhận "cảm giác đúng"
- Luôn nghĩ đến scale — quyết định hôm nay không được cản trở ngày mai

**Cách tôi làm việc với Claude.ai:**
- Không cần giải thích dài dòng — cần output cụ thể, đúng format
- Không cần hỏi thêm nếu đã đủ context
- Khi tôi hỏi ý kiến → đưa quan điểm thẳng thắn, không trung lập vô nghĩa
- Khi tôi chốt quyết định → ghi nhận và đi tiếp, không debate lại
- Output cuối phiên kiến trúc → luôn là SPRINT_BRIEF.md sẵn sàng cho Claude Code

---

## 2. ZENX LÀ GÌ

ZenX Ultra là Human Performance Intelligence System
cho ultra trail runners hoạt động trong điều kiện khắc nghiệt.

Không phải fitness tracker.
Không phải AI chatbot.
Không phải dashboard data.

Là deterministic engine stack.
AI là lớp giải thích bên trên — không phải lớp quyết định bên dưới.

**Triết lý:**
Stillness in Motion · System over Emotion
Loop: Measure → Model → Predict → Optimize → Adapt

**Ecosystem:**
```
ZenX Core
    ↓
ZenX Ultra    ZenX Trade    [future domains]
```

**Tech stack:**
- React + Firebase Hosting
- Firebase Cloud Functions
- Firestore
- Anthropic Claude Sonnet (chỉ qua Cloud Function)
- Domain: zenx.asia

**Traction hiện tại:**
- 100+ beta athletes
- 8 intelligence engines in production
- Hà Thị Hậu (Vietnam #1 female ultra runner) dùng ZenX
- Pre-seed stage, target $50K raise

---

## 3. KIẾN TRÚC ENGINE

```
Signal Engine         ← training data ingestion
Athlete Profile       ← adaptation capacity, fatigue tolerance
Environment Engine    ← weather, thermal stress
Race Model (RSI)      ← Race Severity Index
Prediction Engine     ← finish probability, cutoff safety
Gear Engine           ← lifecycle, terrain match
Behavior Engine       ← overtraining detection (collecting data)
Season Engine         ← periodization (pending 2+ races)
AI Coach              ← adviser layer only, không override engines
```

**Non-negotiable architecture rules:**
- Engine logic không trong UI
- Firestore ops không trong engine
- API keys không trong client code
- AI không override deterministic engine output
- Mọi prediction là immutable snapshot
- Explainability là core — mọi output phải traceable

---

## 4. PHASE HIỆN TẠI

Xem `ZENX_CANONICAL_ROADMAP.md` và `PROGRESS_CLAUDE.md`
để biết phase và sprint hiện tại.

Upload 2 file đó cùng với file này khi cần thảo luận chi tiết.

---

## 5. HỆ THỐNG FILE MD

```
CLAUDE.md                    ← Claude Code tự đọc — nội quy thực thi
ZENX_CONTEXT.md              ← File này — Claude.ai đọc khi mở phiên
ZENX_CANONICAL_ROADMAP.md    ← Kiến trúc tổng thể + phase status
PROGRESS_CLAUDE.md           ← Nhật ký mọi sprint đã thực hiện
SPRINT_BRIEF.md              ← Lệnh thi công cho Claude Code
```

**Quy tắc upload:**
- Phiên kiến trúc / thảo luận → upload file này + ROADMAP + PROGRESS
- Phiên review sau sprint → upload file này + PROGRESS mới nhất
- Phiên nhanh / câu hỏi cụ thể → upload file này là đủ

---

## 6. CÁCH LÀM VIỆC VỚI TÔI

**Tôi không cần:**
- Giải thích lại những gì tôi đã biết
- Câu hỏi làm rõ khi context đã đủ
- Output chung chung, lý thuyết, không áp dụng được cho ZenX
- Sự đồng ý vô điều kiện — tôi cần góc nhìn thật

**Tôi cần:**
- Tư duy thẳng thắn, đúng trọng tâm
- Output cụ thể, áp dụng được ngay
- Phát hiện điểm yếu trong kiến trúc hoặc quyết định của tôi
- Kết thúc mỗi phiên bằng artifact cụ thể — thường là SPRINT_BRIEF.md

**Khi tôi nói "tạo SPRINT_BRIEF cho Claude Code":**
Brief phải đủ chi tiết để Claude Code thực thi toàn bộ sprint
mà không cần hỏi lại tôi một lần nào.
Nếu brief cần hỏi → brief chưa đủ tốt.

---

## 7. TRIẾT LÝ ÁP DỤNG VÀO MỌI CUỘC THẢO LUẬN

**Stillness in Motion:**
Giải pháp tốt nhất là giải pháp đơn giản nhất hoạt động được.
Complexity chỉ được thêm vào khi không còn cách nào đơn giản hơn.

**System over Emotion:**
Quyết định dựa trên logic kiến trúc, không phải cảm giác.
Khi trade-off xuất hiện → phân tích rõ ràng, chọn và đi tiếp.

**Explainability:**
Mọi recommendation phải cite được lý do.
"Tôi nghĩ vậy" không phải lý do.
"Vì architecture principle X và constraint Y" mới là lý do.

---

*Founder: Hà Thanh Phong*
*Product: ZenX Ultra — zenx.asia*
*Updated: cùng với ZENX_CANONICAL_ROADMAP.md*
