# KyanFocus

跨端（**Windows 11 + Android**）、高权限、严格 **¥0 持续费用** 的 2028 西安电子科技大学机电工程学院考研辅助与监督系统。

- **通用计划导入与双端同步**：内置多专业模板（西电机电 841、计算机 408、电子信息/信号与系统、工科专硕数二英二），支持导入自定义 **JSON / Markdown / CSV** 或一键生成网页 AI 定制计划，并通过 Supabase 免费层（`user_plan_profiles` + `KYANPAIR1` 5 秒配对码）实现 Windows 11 ↔ Android 计划、自定义科目、三环进度、搁置休战与错题队列秒级双向同步
- **考期精确排程**：支持任意备考周期（默认 `2026-12-24` → `2027-12-20` 361 天全周期动态排程）
- **视觉体系**：Apple HIG 极简克制设计语言（95% 中性灰白 / 深色 OLED + 统一 Apple 冷蓝三环色阶，全局物理弹簧动效，等宽数字 `tabular-nums`），通过 `packages/design-tokens/design-tokens.json` 单源编译同步至 PC `tokens.css` 与 Android `Theme.kt`
- **零内耗搁置与重排**：支持按日全自动托管（含周末加练、大三期末周自动保底降载、寒暑假强化窗）与「暂时没空 → 搁置几天 → 回归零欠账重排剩余全盘计划」
- **高权限跨端防摸鱼**：
  - Windows 11（Tauri v2 + Rust Win32 API）：1 Hz 前台窗口监控、15s 灵动岛琥珀微颤预警、30s 屏幕使用时间风全屏毛玻璃锁（拦截 `Alt+F4`）、30s 冷静期 + ≥15 字放弃理由存档、事务性 `hosts` 屏蔽与四重安全还原
  - Android（Kotlin + Jetpack Compose）：`AccessibilityService` + `UsageStatsManager` + Supabase Realtime 电脑触发手机 1 秒切入纯黑 OLED 极简时钟锁屏 + Apple 风格三环与 3 张错题速刷桌面小组件
- **严格 ¥0 持续成本**：
  - 无需付费 AI API Key：PC 端 `Alt+A` 全局框选截屏 / Android 拍照与系统分享 → 两步剪贴板接力免费唤起网页端旗舰 AI（Gemini / ChatGPT / DeepSeek / Claude）→ 一键回流沉淀艾宾浩斯错题队列
  - GitHub Actions + GitHub Releases 自动编译、签名与双端 OTA（Windows Ed25519 + 更新前 `hosts` 还原钩子；Android SHA-256 强校验覆盖安装；支持弱网镜像前缀）

## Monorepo 结构

```text
kyanfocus/
├─ .github/workflows/release.yml   # Windows (Tauri v2) + Android (APK) 双端自动编译签名与 Releases 发版
├─ packages/
│  ├─ design-tokens/               # Figma 单源 design-tokens.json -> tokens.css & Theme.kt
│  └─ scheduler-core/              # 361 天排程、搁置重排、艾宾浩斯间隔、Spotlight 中文指令引擎 + 单测
├─ apps/
│  ├─ desktop/                     # Windows 11 Tauri v2 (React 19 + TS + Tailwind v4 + Framer Motion + Rust Win32)
│  └─ android/                     # Android 原生 Kotlin + Jetpack Compose + Accessibility + Widget + APK OTA
├─ supabase/schema.sql             # 10 张核心表 + 严格 owner RLS + Realtime 频道定义
├─ scripts/bump-version.mjs        # 全仓 6 文件版本号一键同步脚本
└─ docs/RELEASE_SETUP.md           # 5 分钟双端签名密钥与 GitHub Secrets 配置指南
```

## 常用开发与发版命令

```powershell
# 校验双端 Design Tokens 零漂移
npm run tokens:verify

# 运行排程核心单元测试（12 项）
npm run test:scheduler

# 本地启动桌面前端开发预览（http://127.0.0.1:1420）
npm --prefix apps/desktop run dev

# 一键同步全仓版本号并触发 GitHub Actions 双端 OTA 发版
node scripts/bump-version.mjs 1.0.0
git add -A
git commit -m "chore(release): bump version to v1.0.0"
git tag -a v1.0.0 -m "Release v1.0.0"
git push origin main --follow-tags
```

完整发版与密钥配置步骤见 [docs/RELEASE_SETUP.md](docs/RELEASE_SETUP.md)。

## 许可协议

本项目采用 **MIT + NO CLAUDE License (`MITNC-1.0` · `LicenseRef-MITNC-1.0`)** 协议：除第 2 条所定义的 Excluded Party（Anthropic, PBC 及其关联方、爬虫、模型与训练管线）外，授予其余个人与机构完整 MIT 权限，详见 [LICENSE](LICENSE)。
