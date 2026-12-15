# Word Ninja — Technical Roadmap & Implementation Spec

Tài liệu đặc tả kỹ thuật chuyển hóa kế hoạch 12 hạng mục và 6 giai đoạn phát triển **Word Ninja** (2D MMORPG học tiếng Anh, lấy cảm hứng từ Ninja School) thành danh sách task gắn trực tiếp với từng file/module trong source hiện tại.

---

## I. Kiến trúc & Nguyên tắc bất biến

| Nguyên tắc | Module / File chịu trách nhiệm | Cơ chế bảo vệ |
|---|---|---|
| **Backend authoritative** | `server.js`, `server/game-world.mjs`, `public/js/state.js` | Mọi hành động `vocabQuestion`, `vocabAnswer`, `combatSkill`, `kill`, `forge`, `evolve`, `claim` trong chế độ `world` đều xác nhận trên server trong PostgreSQL transaction (`FOR UPDATE`). |
| **Không mất dữ liệu** | `server/schema.sql`, `public/js/localbe.js`, `public/js/state.js` | `wn_game_saves` + `wn_word_progress` lưu theo `rev`, batch idempotent (`bid`), migration 1 lần từ `localStorage` không ghi đè cloud save. |
| **Không dùng AI cho quái** | `public/js/world.js`, `public/js/data.js` | Quái vận hành bằng state machine cố định (`wander`, `battle`, `dead`, `charging` telegraph). |
| **Từ vựng chính xác** | `data/dictionary_en_vi.db`, `data/oxford-3000-cefr.json`, `scripts/import-vocabulary.js`, `public/js/vocab*.js` | Nguồn nghĩa Anh–Việt đối soát từ SQLite + Oxford 3000 + curated overrides; không ghi đè nghĩa bằng AI. |
| **Android offline** | `public/js/offline-dictionary.js`, `public/js/state.js`, `scripts/prepare-android.mjs`, `scripts/configure-android.mjs` | Đóng gói Phaser, `sql.js` WASM, `dictionary_en_vi.db` và bộ từ vựng curated vào APK; khóa màn hình ngang. |
| **Pixel art 2D thống nhất** | `public/js/art*.js`, `public/js/world.js` | Toàn bộ nhân vật, trang bị (6 slot ngoại hình + vũ khí), quái, NPC và map dựng từ SVG/Canvas sprite. |

---

## II. Ma trận 12 Hạng mục & Trạng thái trên Source

### 1. Hệ thống từ vựng (P0)
- **Files**: `public/js/vocab.js`, `public/js/vocab2.js`, `public/js/vocab3.js`, `server/vocabulary-api.js`, `server/vocabulary-question-display.mjs`, `scripts/import-vocabulary.js`, `scripts/audit-vocabulary.js`, `public/js/state.js`.
- **Đã có**:
  - 246 mục từ curated (`A1`–`B2`, 18 chủ đề) kèm `ipa`, `pos`, `def`, `ex`, `exVi`, `alt`.
  - Pipeline import SQLite + Oxford 3000 vào PostgreSQL (`PLAYABLE_VOCAB_SQL`).
  - Thuật toán chọn từ `S.pickWord()` ưu tiên từ đến hạn ôn (`due`), hay sai (`wr`), và từ mới theo cấp CEFR của map (`S.poolFor()`), tránh lặp 4 từ gần nhất.
  - SRS 5 mức (`box 0..5`) trong `CORE.OPS.answer` và `S.record`.
- **Đã bổ sung**:
  - Khôi phục `isOfflineAndroidApp()` + `WNOfflineDictionary.enrich()` trong `public/js/state.js` để chế độ Android APK giữ nguyên bộ từ curated và làm giàu nghĩa/IPA/ví dụ từ SQLite ngoại tuyến.
- **Task tiếp theo**:
  - Tích hợp trình nhập bộ từ Anki (`.apkg` / CSV TSV) vào `scripts/import-anki.mjs` và bảng `wn_user_decks` (đầu vào: file Anki; đầu ra: bộ từ cá nhân gắn tag `anki`; test: kiểm tra không trùng nghĩa và giữ tiến trình SRS khi import lại).
  - Bổ sung từ vựng cấp độ `C1`–`C2` cho các bản đồ cuối game (`spiritforest`, `thunderrange`, `fatehall`).

### 2. Hệ thống chiến đấu (P0)
- **Files**: `public/js/battle.js`, `public/js/world.js`, `public/js/ui.js`, `server/game-world.mjs`.
- **Đã có**:
  - Trạng thái chiến đấu đầy đủ, combo streak, accuracy HUD, telegraph đòn mạnh của quái, hệ thống VFX chém/kỹ năng/chí mạng/đẩy lùi trong `world.js` và `battle.js`.
  - Server xác nhận sát thương, `minFight`, chống nhận thưởng 2 lần (`kills[id]`, `spawnKills[spawnKey]`).
- **Task tiếp theo**:
  - Bổ sung test tự động cho mốc thưởng combo (3, 5, 10, 20, 30) trên cả `core.js` và `server/game-world.mjs`.

### 3. Hệ thống kỹ năng 3 môn phái (P0)
- **Files**: `public/js/data.js` (`CLASSES`, `SKILLS`), `public/js/core.js`, `public/js/panels.js`, `public/js/world.js`.
- **Đã có**:
  - Đủ 3 môn phái (`kiem`: Kiếm Ảnh, `anh`: Ảnh Hành, `linh`: Linh Ẩn), 18 kỹ năng/môn phái = 54 kỹ năng từ cấp 10 đến cấp 50, phân loại `active` / `passive` với MP, hồi chiêu, animation và cây kỹ năng SVG.
- **Task tiếp theo**:
  - Tinh chỉnh cân bằng MP/cooldown cho các kỹ năng bậc 45–50 và kiểm thử toàn bộ 54 kỹ năng trong `tests/skill-animations.test.js`.

### 4. Hệ thống nhân vật & trang bị (P1)
- **Files**: `public/js/data.js` (`ITEMS`, `EVOLVE`), `public/js/core.js`, `public/js/art.js`, `public/js/main.js`, `public/js/panels.js`.
- **Đã có**:
  - 101 vật phẩm qua 5 bậc hiếm, 6 vị trí hiển thị trực tiếp lên sprite nhân vật (`hat`, `mask`, `necklace`, `armor`, `gloves`, `boots`) + vũ khí tiến hóa bậc I–V, cường hóa `+0..+5`, khóa đồ.

### 5. Bản đồ & hệ thống quái vật (P1)
- **Files**: `public/js/data.js` (`MAPS`, `MONSTERS`), `public/js/art_world*.js`, `public/js/art_monsters*.js`, `public/js/world.js`.
- **Đã có**:
  - 12 bản đồ từ `village` đến `fatehall` (Lv.1–50), 36 quái vật (thường, tinh anh, boss) với hồi sinh theo từng `spawnId`.

### 6. Nhiệm vụ & hệ thống phần thưởng (P1)
- **Files**: `public/js/data.js` (`QUESTS`), `public/js/core.js`, `public/js/panels.js`.
- **Đã có**: 59 nhiệm vụ chính tuyến & phụ tuyến (`kill`, `killAny`, `topic`, `collect`, `forge`, `practice`, `cls`, `level`, `evolve`).
- **Task tiếp theo**:
  - Bổ sung nhiệm vụ hằng ngày reset theo ngày (`daily_quests` theo UTC+7) trong `core.js` và `server/game-world.mjs` (đầu vào: timestamp ngày hiện tại; đầu ra: 3–5 nhiệm vụ hằng ngày; test: không thể nhận thưởng lặp trong cùng ngày).

### 7. Giao diện người chơi & UI/UX Android ngang (P0)
- **Files**: `public/index.html`, `public/css/style.css`, `public/js/ui.js`, `public/js/world.js`, `scripts/configure-android.mjs`.
- **Đã có**:
  - Joystick cảm ứng đa điểm (`moveStick`) có pointer capture, nút tương tác/nhảy, bàn phím ảo khi chiến đấu, CSS responsive cho `@media (max-height: 560px) and (orientation: landscape)`.
- **Đã bổ sung**:
  - Đổi `podbot-orientation` sang `landscape` trong `public/index.html`.
  - Ẩn nút tài khoản cloud khi đang vào trận (`body.inbattle .account-action`) và thu gọn thẻ học từ trên màn hình ngang thấp.

### 8. Hệ thống âm thanh & phát âm (P2)
- **Files**: `public/js/sound.js`, `public/js/ui.js`, `public/js/panels.js`, `public/audio/*`.
- **Đã có**: Nhạc nền, SFX chiến đấu/rèn đồ/lên cấp, tự động phát âm tiếng Anh khi trả lời đúng (`WNPronunciation.speak`).
- **Đã bổ sung**:
  - Nút nghe phát âm thủ công `🔊` (`WNPronunciation.speakManual`) trên thẻ học từ, màn hình lộ đáp án, sổ tay và kết quả tra từ điển.
  - Tùy chọn giọng đọc Mỹ (`en-US`) / Anh (`en-GB`) lưu bền vững trong `localStorage`.

### 9. Hệ thống học tập & thống kê (P0)
- **Files**: `public/js/panels.js` (`VIEWS.book`), `public/js/ui.js`, `public/css/style.css`.
- **Đã có**: Sổ tay từ vựng với bộ lọc (`Đã gặp`, `Hay sai`, `Cần ôn`, `Đã thuộc`, `Chưa gặp`) và lọc theo chủ đề.
- **Đã bổ sung**:
  - Dashboard học tập ngay trong Sổ tay: tổng từ đã gặp, đang nhớ, đã thuộc, **cần ôn**, **tỷ lệ chính xác (%)**, và thanh tiến trình theo cấp **CEFR (A1–B2)**.
  - Đủ **4 chế độ luyện tập**: 1. Ôn từ hay sai, 2. Ôn từ đến hạn, 3. Luyện từ đã gặp, 4. **Kiểm tra tổng hợp** (`mixed`, tối đa 12 từ).
  - Khung **Từ điển Anh–Việt ngoại tuyến** tra cứu trực tiếp trong Sổ tay.

### 10. Hệ thống Android Offline (P0)
- **Files**: `public/js/offline-dictionary.js`, `public/js/state.js`, `scripts/prepare-android.mjs`, `capacitor.config.json`, `.github/workflows/android-apk.yml`.
- **Đã có**: Adapter `sql.js` đọc `data/dictionary_en_vi.db`, workflow GitHub Actions build APK.
- **Đã bổ sung**:
  - Nhúng `js/offline-dictionary.js` vào `public/index.html`.
  - `scripts/prepare-android.mjs` tự động patch `www/index.html` dùng `vendor/phaser.min.js` và `vendor/sql-wasm.js` nội bộ để chạy 100% không cần Internet.
- **Task tiếp theo**:
  - Bổ sung hàng đợi đồng bộ offline→online (`offlineSyncQueue`) khi thiết bị có mạng trở lại và đăng nhập tài khoản cloud (đầu vào: diff `words` + `stats`; đầu ra: merge an toàn theo `last` timestamp mới nhất).

### 11. Hiệu năng & chất lượng code (P1)
- **Files**: `scripts/check.js`, `tests/*.test.js`, `server.js`.
- **Tiêu chí test**:
  - `npm run check`: pass 100% kiểm tra cú pháp toàn bộ JS.
  - `npm test`: pass toàn bộ suite (`android-packaging`, `audio-pronunciation`, `game-world`, `mobile-equipment-visuals`, `skill-animations`, `learning-dashboard`, và `vocabulary-import` trên Node >= 22.5).

### 12. Nội dung mở rộng dài hạn (P3)
- Bang hội học tập, Đấu trường từ vựng PvP, Sự kiện theo mùa, Thành tựu — chỉ triển khai sau khi hoàn thành kiểm thử thực tế trên APK Android.

---

## III. Lộ trình thực thi theo 6 giai đoạn

| Giai đoạn | Mục tiêu | File trọng tâm | Tiêu chí nghiệm thu |
|---|---|---|---|
| **1. Ổn định nền tảng (P0)** | Khóa cấu trúc dữ liệu, sửa lỗi offline Android & test | `state.js`, `index.html`, `prepare-android.mjs`, `tests/` | `npm run check` và toàn bộ unit test pass, không mất dữ liệu save |
| **2. Hoàn thiện hệ thống học (P0)** | Dashboard CEFR, 4 chế độ ôn, từ điển offline, nút phát âm | `panels.js`, `sound.js`, `ui.js`, `offline-dictionary.js` | Tra từ offline hoạt động, đủ 4 chế độ luyện, phát âm US/UK |
| **3. Hoàn thiện gameplay (P0)** | Cân bằng combo & 54 kỹ năng 3 môn phái | `battle.js`, `core.js`, `data.js`, `game-world.mjs` | Server authoritative 100%, không lỗi state khi spam/timeout |
| **4. RPG & Nội dung (P1)** | Nhiệm vụ hằng ngày, boss & cân bằng đồ Lv.1–50 | `data.js`, `core.js`, `panels.js`, `game-world.mjs` | Nhiệm vụ ngày reset chuẩn, trang bị/map mở khóa đúng cấp |
| **5. Android APK (P0)** | Build APK ngang, chạm mượt, SQLite offline + sync | `capacitor.config.json`, `scripts/*android*`, `style.css` | APK cài đặt & chơi offline mượt trên thiết bị thật |
| **6. Kiểm thử & Phát hành** | Full regression test, đóng gói source & APK | `.github/workflows/android-apk.yml`, `README.md` | Mọi test pass, build APK & ZIP sạch |
