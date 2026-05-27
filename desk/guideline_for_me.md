# ZenX Ultra — Dev & Git Guideline
**Solo Dev · 2 máy (Nhà + Công ty)**
Last updated: 2026-05-27

---

## NGUYÊN TẮC CỐT LÕI

> **1 source of truth duy nhất = máy vừa deploy thành công.**
> GitHub remote = backup + bridge giữa 2 máy.
> Firebase = production. Không bao giờ edit trực tiếp trên Firebase Console (trừ role/secrets).

---

## I. GIT WORKFLOW

### Sơ đồ tổng quát

```
[Nhà]       ──push──▶ [GitHub remote] ──pull──▶ [Công ty]
[Công ty]   ──push──▶ [GitHub remote] ──pull──▶ [Nhà]
```

---

### 1. Workflow bình thường (không có conflict)

#### Bắt đầu làm việc (máy nào cũng vậy)
```powershell
git pull origin main
```
✅ Fast-forward, không conflict → làm việc bình thường.

#### Kết thúc làm việc
```powershell
npm run build                          # Build trước để verify không lỗi
git add .                              # Hoặc chỉ định file cụ thể
git commit -m "D3-S2: mô tả ngắn"     # Commit rõ ràng
git push origin main                   # Push lên remote
firebase deploy --only hosting         # Deploy lên production
```

---

### 2. Khi có conflict sau git pull

Xảy ra khi 2 máy có commit riêng biệt (diverged).
**Rule:** Máy vừa deploy thành công = source of truth.

```powershell
# Abort merge đang dở
git merge --abort        # hoặc git rebase --abort nếu đang rebase

# Reset về remote (hoặc về local — xem rule bên dưới)
git fetch origin
git reset --hard origin/main    # ← lấy remote về (nếu remote là đúng)
# HOẶC
git push origin main --force    # ← đẩy local lên (nếu local là đúng)

# Verify
git status
# → "nothing to commit, working tree clean" = OK
```

#### Cách nhớ nhanh: "Ai deploy cuối cùng thì người đó đúng"
| Tình huống                            | Làm gì |
|-----------                            |--------|
| Nhà deploy xong, sang công ty         | `git pull origin main` (bình thường) |
| Công ty có sửa chưa push, nhà đã push | Công ty: `git reset --hard origin/main` (bỏ local, lấy remote) |
| Local đã deploy OK, remote cũ hơn     | `git push origin main --force` |

---

### 3. Commit message convention

```
D3-S2: Qualifications schema + Admin light theme
fix: seedRaces eventId vhu → vht
feat: QualificationEditor + adminTokens light theme
hotfix: STATUS_COLORS missing in AdminRacesTab
```

**Format:** `[phase/type]: mô tả ngắn gọn`
- Phase: D1, D2, D3-S1, D3-S2...
- Type: feat, fix, hotfix, refactor, deploy

---

### 4. Xem lịch sử để biết đang ở đâu

```powershell
git log --oneline -5          # 5 commit gần nhất
git diff origin/main          # Local khác remote ở chỗ nào
git status                    # File nào chưa commit
```

---

## II. NPM

### Khái niệm nhanh
NPM = trình quản lý thư viện cho JavaScript/Node.js.
`package.json` = danh sách thư viện dự án cần.
`node_modules/` = thư viện đã tải về (KHÔNG commit lên git).

### Các lệnh dùng hàng ngày

```powershell
npm run dev          # Chạy local dev server (hot reload)
npm run build        # Build production bundle → dist/
npm install          # Tải lại toàn bộ thư viện (khi clone về máy mới)
```

### Khi nào cần chạy `npm install`?
- Clone repo về máy mới (chưa có `node_modules/`)
- Sau khi pull có thay đổi `package.json`
- Sau khi thấy lỗi "Module not found"

### Build trước khi deploy — luôn luôn
```powershell
npm run build        # Verify không lỗi build
# Nếu OK mới chạy firebase deploy
```

---

## III. FIREBASE

### Deploy theo scope (dùng đúng scope = nhanh hơn)

```powershell
# Chỉ frontend (thay đổi UI/code)
firebase deploy --only hosting

# Chỉ Cloud Functions (thay đổi functions/index.js)
firebase deploy --only functions

# Cả hai (thay đổi cả frontend + functions)
firebase deploy --only hosting,functions

# Full deploy (hosting + functions + rules)
firebase deploy
```

### Khi nào deploy gì?

| Thay đổi                                      | Deploy |
|----------                                     |--------|
| UI, pages, engines, components                | `--only hosting` |
| functions/index.js (AI Coach, getWeather...)  | `--only functions` |
| firestore.rules hoặc storage.rules            | `firebase deploy --only firestore:rules` |
| Secrets (API keys)                            | `firebase functions:secrets:set KEY_NAME` → sau đó `--only functions` |

### Xem logs Cloud Functions (khi AI Coach lỗi)
```powershell
firebase functions:log --only askCoach
firebase functions:log --only getWeather
```

---

## IV. CHECKLIST TRƯỚC KHI ĐỔI MÁY

### Trước khi rời máy (nhà hoặc công ty)
```powershell
npm run build          # Verify build OK
git add .
git commit -m "..."
git push origin main
firebase deploy --only hosting   # Deploy nếu cần
```

### Khi đến máy mới
```powershell
git pull origin main   # Sync về
# Nếu conflict → git merge --abort → git reset --hard origin/main
npm run dev            # Kiểm tra local chạy OK
```

---

## V. CÁC LỖI HAY GẶP & CÁCH XỬ LÝ

| Lỗi                                   | Nguyên nhân               | Fix |
|-----                                  |-------------              |-----|
| `diverged, 1 and 1 different commits` | 2 máy commit riêng        | Chọn source of truth, force push hoặc reset |
| `Module not found`                    | node_modules thiếu        | `npm install` |
| `Build failed`                        | Lỗi code                  | Đọc error, fix code trước khi deploy |
| `invalid x-api-key`                   | Firebase secret sai/cũ    | `firebase functions:secrets:set KEY` → redeploy functions |
| `CORS error`                          | Cloud Function chưa có CORS header | Kiểm tra `functions/index.js` |
| `ReferenceError: X is not defined`    | Import thiếu hoặc export chưa có | Kiểm tra file đang import X |

---

## VI. CẤU TRÚC PROJECT (nhắc nhanh)

```
src/
├── lib/engines/     ← Logic thuần (không có Firestore, không có UI)
├── lib/db/          ← Tất cả Firestore operations
├── pages/           ← UI pages
├── pages/admin/     ← Admin tool (light theme, adminTokens.js)
├── components/ui/   ← Reusable components
└── lib/i18n/        ← VI/EN strings

functions/
└── index.js         ← Cloud Functions (AI Coach, Weather proxy)
```

**Rule không bao giờ phá vỡ:**
- Engine logic không đặt trong UI/pages
- Firestore ops không đặt trong engines
- API keys không bao giờ trong client code
- Mọi string mới → thêm vào cả `vi.js` + `en.js`

---

*File này là living document — update khi gặp tình huống mới.*
