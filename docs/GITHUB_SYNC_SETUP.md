# KyanFocus GitHub 私有仓双端同步 & 静态计划托管（方案三 · ¥0 永不休眠）

> 相比第三方数据库免费层（7 天不访问自动暂停），**GitHub 私有仓库同步 + 公开静态托管计划** 做到真正的 ¥0 终身免费、永不休眠、数据完全归自己掌控，并支持 `If-None-Match (ETag / 304)` 零配额消耗后台轮询（电脑开专注，手机 6 秒内自动切入 OLED 锁屏）。

---

## 1. 准备工作（已自动完成）

1. 已在你的 GitHub 账号下创建私有数据仓库：`icts-hub/kyanfocus-data`（仅你本人可见，用于存储 `sync-state.json` 与 `focus-lock.json`）。
2. 官方 4 套公开专业模板已静态托管在主仓库 `docs/plans/` 目录，任何用户无需登录即可通过以下 Raw URL 一键订阅导入：
   - 西电机电 841：`https://raw.githubusercontent.com/icts-hub/kyanfocus/main/docs/plans/xidian-841-2028.json`
   - 计算机 408 统考：`https://raw.githubusercontent.com/icts-hub/kyanfocus/main/docs/plans/cs-408-2028.json`
   - 电子信息 · 信号与系统：`https://raw.githubusercontent.com/icts-hub/kyanfocus/main/docs/plans/ee-signal-2028.json`
   - 工科专硕（数二/英二）：`https://raw.githubusercontent.com/icts-hub/kyanfocus/main/docs/plans/eng-master-math2-2028.json`

---

## 2. 30 秒生成最小权限 Fine-grained PAT（仅授权单仓）

为绝对安全，**严禁**使用 Classic Token 的全账号 `repo` 权限，请按以下 4 步创建仅限 `kyanfocus-data` 单仓的细粒度令牌：

1. 打开 GitHub：`Settings` → 左侧最下方 `Developer settings` → `Personal access tokens` → **`Fine-grained tokens`** → 点击 **`Generate new token`**。
2. Token name 填 `KyanFocus Sync`，Expiration 选 `1 year`（或 `No expiration`）。
3. **Repository access** 勾选 **`Only select repositories`** → 下拉只选中 **`icts-hub/kyanfocus-data`**。
4. **Permissions → Repository permissions** 中只把 **`Contents`** 改为 **`Read and write`**，其余全部保持 `No access` → 拉到底部点击 **`Generate token`** 并复制 `github_pat_...`。

---

## 3. 双端 10 秒配对

1. **Windows 桌面端**：打开左下角「偏好与设置」→「外观与同步」→ 在 **GitHub 私有数据仓同步** 卡片中确认仓库为 `icts-hub/kyanfocus-data`，粘贴刚才的 `github_pat_...`，点击 **保存设置**（自动校验连通性并首次上云）。
2. **复制 `KYANPAIR2` 配对码**：打开侧边栏「导入计划与双端同步」→「导出与双端同步」→ 点击 **复制手机配对码**。
3. **Android 手机端**：打开「监督与设置」→ 在同步卡片一键粘贴 `KYANPAIR2:...` → 点击 **配对**，完成！

此后：
- 任意一端修改计划、勾选任务、设置搁置重排、复习错题，15 秒内自动双向同步；
- Windows 端开始专注，Android 手机在 **6 秒内** 自动拉起 OLED 深色时钟锁屏（ETag `304 Not Modified` 不消耗 GitHub 5,000 次/小时配额）。
