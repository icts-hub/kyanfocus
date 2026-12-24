# KyanFocus — Architecture & Product Specification (`SPEC.md`)

## 1. Mission & Target Profile
- **Product Name**: `KyanFocus`
- **Target Exam**: 2028 全国硕士研究生招生考试（**西安电子科技大学 · 机电工程学院**）
- **Timeline**: `2026-12-24` (Day 1) → `2027-12-20` (Exam Day) · **361 Days**
- **Exam Subjects & Locked Resources**:
  - **数学一 (`math1`)**: 张宇《基础30讲》+ 张宇《强化36讲》+ 张宇《1000题》+ 近 15 年真题套卷 + 李林 6+4 套卷
  - **英语一 (`english1`)**: 红宝书 / 墨墨核心词循环 + 长难句 + 张剑《黄皮书》近 15 年真题精读与模考
  - **841 机械原理 (`mech841`)**: 孙桓《机械原理》（第 8/9 版）全 14 章 + 西电 841 历年真题 2–3 遍 + 高频画图/计算模板
  - **思想政治理论 (`politics`)**: 2027 年 8 月底启动（强化课 + 肖 1000 题 → 11 月肖八选择 → 12 月肖四背诵）
- **Operating Cost Constraint**: **严格 ¥0 持续运行费用**
  - 纯本地确定性排程/艾宾浩斯/Spotlight/学情聚合引擎（无付费 LLM API）
  - 网页端旗舰 AI（ChatGPT / Gemini / DeepSeek / Claude）两步剪贴板接力 + 周复盘 Markdown Prompt 打包
  - Supabase 免费层承载个人全年结构化数据 + Realtime 跨端秒级锁机频道
  - GitHub Actions + GitHub Releases 免费托管双端自动签名构建与 OTA 更新

---

## 2. Apple HIG Visual & Interaction Contract
- **Figma Single Source of Truth**: [`X13qQAAUbgKeb9ib04UbnH`](https://www.figma.com/design/X13qQAAUbgKeb9ib04UbnH)
  - Page 1 (`0:1`): `01 · Tokens & Components` — Primitives, Semantic Light/Dark, Dimensions, `SF Pro` Text Styles, Effect Styles & Official Apple `iOS 26` / `macOS 26` Linked Kit Showcase (`13:2412`)
  - Page 2 (`5:2`): `02 · Today Dashboard & Dynamic Island` — Screen 1 (Desktop Light `18:198`, Desktop Dark OLED `18:366`, Mobile iOS 26 Shell `18:538`) & Screen 2 (Dynamic Island 2.0 4 states + Minimal Spotlight `18:587`)
  - Page 3 (`5:3`): `03 · Screen Time Blocker & Bottom Sheets` — Screen 3 (Light `15:121`, Dark `15:147`) & Screen 4 (5 iOS 26 Bottom Sheet Drawers `15:173`; code implementation enforces the same unified monochrome + single cool-blue tonal palette locked in `design-tokens.json`)
- **Design Token Compilation**:
  - Source: [`packages/design-tokens/design-tokens.json`](packages/design-tokens/design-tokens.json)
  - Desktop CSS output: [`packages/design-tokens/dist/tokens.css`](packages/design-tokens/dist/tokens.css)
  - Android Compose output: [`packages/design-tokens/dist/Theme.kt`](packages/design-tokens/dist/Theme.kt)
- **Strict Visual Rules**:
  - 90% neutral surface area (`#F2F2F7` / `#FFFFFF` Light; `#000000` / `#1C1C1E` Dark), subtle diurnal ambient tint (`morning` / `afternoon` / `night`), `0.5px` low-opacity separators.
  - Accent colors reserved strictly for semantic states: Blue `#007AFF` (数学一 / CTA), Indigo `#5856D6` (841 机械原理 / 专注态), Green `#34C759` (英语一 / 达标), Amber `#FF9500` (政治 / 温和预警), Red `#FF3B30` (拦截 / 断签红标 / 放弃).
  - High-translucency frosted glass (`backdrop-filter: blur(24px) saturate(180%)` + Windows 11 native Mica/Acrylic).
  - **Hard Bans**: No neon glow shadows, no cyber gradient cards, no linear easing, no proportional numerals on clocks/countdowns (`font-variant-numeric: tabular-nums` mandatory).
  - **Physics**: Web Framer Motion `{ type: "spring", stiffness: 400, damping: 30 }`, Android Compose `spring(dampingRatio = 0.75f, stiffness = 400f)`, button press `scale: 0.97`.

---

## 3. Monorepo Architecture
```text
kyanfocus/
├── .github/workflows/release.yml       # Tag-triggered Windows (Tauri v2) & Android (APK) signed OTA pipeline
├── docs/RELEASE_SETUP.md               # 5-minute signing keys & GitHub Secrets setup guide
├── scripts/bump-version.mjs            # Cross-platform version synchronizer (package.json, tauri, Cargo, Gradle)
├── supabase/schema.sql                 # 10 PostgreSQL tables, RLS policies, indexes, Realtime publication
├── packages/
│   ├── design-tokens/                  # Figma-exported SSOT JSON + CSS/Kotlin compiler
│   └── scheduler-core/                 # Pure-function 361-day planner, rollover, Ebbinghaus, Spotlight parser + tests
├── apps/
│   ├── desktop/                        # [Phase 1–2] Tauri v2 (React 19 + TS + Tailwind + Framer Motion + Rust Win32)
│   └── android/                        # [Phase 3] Kotlin + Jetpack Compose + Accessibility + Overlay + Widget + OTA
└── SPEC.md
```

---

## 4. Core Functional Modules

### Module A · 361-Day Dynamic Study Scheduler (`packages/scheduler-core`)
1. **Four Phases**:
   - `foundation` (`2026-12-24` – `2027-06-30`, 189 days): 张宇基础30讲 (听课:刷题 = 1:2) + 1000题 A 组；英语一红宝书 + 长难句 + 4月起早年真题精读；841 孙桓大三轻度铺垫。
   - `intensive` (`2027-07-01` – `2027-09-30`, 92 days): 张宇强化36讲 + 1000题 B/C 组（日均 ≥ 4–5h）；英语一黄皮书近 15 年阅读 + 9 月新题型/翻译；841 孙桓全章精刷 + 课后题；8 月底启动政治强化 + 1000 题。
   - `past_papers` (`2027-10-01` – `2027-11-30`, 61 days): 数学一 08:30–11:30 限时 3h 近 15 年真题；841 西电历年真题 2–3 遍 + 画图/计算模板；英语一作文模板默写 + 近 3 年留卷模考；政治二刷错题 + 11 月肖八选择。
   - `sprint` (`2027-12-01` – `2027-12-20`, 20 days incl. exam day): 全科全真模考、李林 6+4 套卷、肖四分析题背诵、全年高频错题本清仓。
2. **Daily Task Tiers**:
   - `core`: Decides 3-ring closure and minimum passing line.
   - `ebbinghaus`: Auto-injected due `mistake_cards` reviews.
   - `flexible`: Buffer/extension exercises compressed first during rollover.
3. **Undergrad Conflict De-loading**: `normal` / `exam_week` / `full_lab` dates automatically reduce load to maintenance baseline (vocab + touchstone problems) without breaking streak.
4. **Anti-Avalanche Dynamic Rollover**:
   - `defer_next_day`: Moves unfinished `core` tasks to `T+1` and trims `T+1` flexible tasks to preserve daily hour ceiling.
   - `spread_phase`: Distributes unfinished `core` load evenly across remaining non-overloaded days in the current phase.
   - Triggers red lag alert when any subject lags baseline schedule by `> 3` days.
5. **Math 1 Guardrail**: Rolling 7-day / 30-day Math 1 share monitored across `foundation` and `intensive`; warns if `< 40%`.

### Module B · Focus Timer & YPT Visualizations
- Optimistic UI task-to-focus start (0ms local commit, background Supabase upsert).
- 24-hour subject timeline + annual GitHub-style study heatmap.
- Daily Minimum Passing Line: `math_quota_met && english_vocab_done && due_mistakes_cleared`.

### Module C · Anki-Lite Ebbinghaus Queue
- Base intervals `[1, 3, 7, 15, 30]` days with mastery multiplier:
  - `forgot`: resets step to `0` (next review in `1` day).
  - `fuzzy`: holds/softens interval (`max(1, round(prev * 1.2))` or step `min(step, 1)` -> `3` days).
  - `mastered`: advances step (`step + 1`) up to `30` days (and `60` days for extended mastery).

### Module D · System-Level High-Privilege Supervision
- **Windows 11 (Rust Win32 API)**:
  - Tray resident, auto-start, 1 Hz foreground window title + process monitor (`GetForegroundWindow` + `QueryFullProcessImageNameW`).
  - 3-stage graceful interception: 15s Dynamic Island amber breathing shake → 30s full-screen translucent Screen Time blocker (intercepts casual `Alt+F4`) → 30s cooldown + ≥15-character mandatory reason logged to `violation_logs` (permanent red marker on timeline & heatmap).
  - Transactional `hosts` blocker bounded by `# BEGIN KYANFOCUS BLOCK` / `# END KYANFOCUS BLOCK` markers, automatically restored on session end, crash-recovery startup sweep, or pre-OTA restart hook.
- **Android (Kotlin + Jetpack Compose)**:
  - `UsageStatsManager` + `AccessibilityService` + `SYSTEM_ALERT_WINDOW`.
  - Sub-second cross-device lock via Supabase Realtime subscription on `focus_sessions`.
  - Apple-styled home screen Widget (3 rings + quick-review 3 due mistake cards) + `HapticFeedback`.

### Module E · Local Delight & Low-Friction Engine (0 API, 0 Latency)
- **Dynamic Island 2.0**: Windows SMTC waveform/media control + rain/library white noise + drag-and-drop image capture to `mistake_cards` + silent Thought Dump surfaced during break countdown.
- **Spotlight (`Alt + Space`)**: Instant Chinese fuzzy command parser (`开 50 数学`, `延 机械原理`, `记 错题 1000题 P14`, `杂 取快递`) + local Math 1 & 841 formula lookup cards.
- **Anti-Collapse Micro-Start**: Detects 2 consecutive interrupted sessions `< 15m` or `> 60m` overdue start → opens 10-min micro-start sheet.
- **Energy Peak Diagnostics**: Local SQLite/SQL 14-day correlation across `energy_logs`, `focus_sessions`, and `violation_logs` rendered with calm, non-preachy copy templates.

### Module F · Zero-Cost Web Flagship AI Bridge
- Global snip (`Alt + A` on PC / camera or system share on Android) → preset Socratic/step-by-step prompt selector → 2-step clipboard relay (Step 1: HD screenshot on clipboard + open user-configured web AI URL; Step 2: 1-click/hotkey swap clipboard to structured prompt after `Ctrl+V` paste) → 1-click flowback into `mistake_cards`.
- Sunday weekly review Markdown Prompt bundler aggregating real local SQL stats.

### Module G · Zero-Cost Dual-Platform GitHub OTA
- `scripts/bump-version.mjs` syncs all manifests + prints Conventional Commit & `vX.Y.Z` tag commands.
- `.github/workflows/release.yml` builds signed Tauri v2 installer + `latest.json` (Windows) and signed APK + SHA-256 + `android-latest.json` (Android), supporting optional `RELEASE_REPO` for private source repos.
- Both platforms support optional mirror URL prefix for weak-network acceleration; PC updater enforces pre-restart `hosts` restore & focus lock teardown.

---

## 5. Phased Delivery Plan
- **Phase 0** *(Current)*: Git/CI setup, `SPEC.md`, `supabase/schema.sql`, `study_syllabus_2028.json`, `scheduler-core` + unit tests + CLI demo, Figma 4 core screens, `design-tokens.json` → `tokens.css` & `Theme.kt`.
- **Phase 1**: Tauri v2 Windows MVP — 1:1 Figma UI, Supabase offline-first sync, 361-day dashboard, 3-ring progress, focus timer, Dynamic Island 2.0 (SMTC/drag/thought dump), Spotlight, micro-start, Ebbinghaus mistake queue.
- **Phase 2**: Rust Win32 high-privilege supervision (15s amber / 30s frosted blocker / 30s cooldown / safe `hosts` guard), `Alt + A` snip & 2-step web AI clipboard relay, weekly review Prompt bundler, Tauri v2 OTA + pre-restart safety hook, Windows CI release verification.
- **Phase 3**: Android Kotlin + Jetpack Compose app synced with `Theme.kt`, mobile dashboard/camera AI bridge, Apple-style Widget, haptics, AccessibilityService + Supabase Realtime PC-triggered instant phone lock, Android SHA-256 OTA installer, full dual-platform release verification.
