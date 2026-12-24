# KyanFocus 5 分钟双端自动发版与 OTA 一次性配置指南

本项目基于 **GitHub Actions + GitHub Releases** 实现 Windows 11 (Tauri v2) 与 Android (Kotlin/Compose) 的 **¥0 持续费用自动编译、签名与双端 OTA 更新**。

---

## 1. 生成 Windows 端 Tauri Ed25519 签名密钥对（1 分钟）

在项目根目录或任意终端运行（需已安装 `@tauri-apps/cli`）：

```powershell
# 生成密钥对到用户目录（绝对不要放进 git 仓库内！）
npx @tauri-apps/cli signer generate -w "$HOME\.kyanfocus-keys\tauri.key"
```

终端会提示设置密码（可留空或设置强密码），完成后生成两个文件：
- **私钥**：`~/.kyanfocus-keys/tauri.key`（全文填入 GitHub Secret `TAURI_SIGNING_PRIVATE_KEY`）
- **公钥**：`~/.kyanfocus-keys/tauri.key.pub`（填入 `apps/desktop/src-tauri/tauri.conf.json` 的 `plugins.updater.pubkey`）

---

## 2. 生成 Android Release Keystore 并转 Base64（2 分钟）

使用 JDK 自带的 `keytool` 生成签名证书（同样放在仓库外部）：

```powershell
New-Item -ItemType Directory -Force "$HOME\.kyanfocus-keys" | Out-Null

keytool -genkeypair -v `
  -keystore "$HOME\.kyanfocus-keys\kyanfocus-release.jks" `
  -alias kyanfocus `
  -keyalg RSA -keysize 2048 -validity 10000

# 转为单行 Base64 并复制到剪贴板（填入 GitHub Secret ANDROID_KEYSTORE_BASE64）
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\.kyanfocus-keys\kyanfocus-release.jks")) | Set-Clipboard
```

> ⚠️ 务必妥善备份 `.jks` 文件与密码；丢失后旧手机将无法直接覆盖安装新版 APK。

---

## 3. 配置 GitHub Secrets 与 Variables（1 分钟）

打开仓库 **Settings → Secrets and variables → Actions**：

### Secrets（必填）
| Secret 名称 | 填入内容 | 用途 |
|---|---|---|
| `TAURI_SIGNING_PRIVATE_KEY` | `~/.kyanfocus-keys/tauri.key` 完整内容 | Tauri v2 安装包与 `latest.json` Ed25519 签名 |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | 生成 Tauri 密钥时设置的密码（若无则留空字符串） | 解锁 Tauri 私钥 |
| `ANDROID_KEYSTORE_BASE64` | 上一步剪贴板中的 Base64 字符串 | CI 还原 Android 签名证书 |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore 密码 | Gradle Release 签名 |
| `ANDROID_KEY_ALIAS` | `kyanfocus` | Keystore 别名 |
| `ANDROID_KEY_PASSWORD` | Key 密码 | Gradle Release 签名 |

### 私有源码仓兼容（可选，若源码仓为 Private 且希望客户端免 Token 公开拉取 OTA）
| 类型 | 名称 | 填入内容 |
|---|---|---|
| Variable | `RELEASE_REPO` | 独立的公开 Releases 仓库，格式 `owner/kyanfocus-releases`（不填则默认发布到当前仓库） |
| Secret | `RELEASE_REPO_TOKEN` | 对 `RELEASE_REPO` 拥有 `contents: write` 权限的 Fine-grained PAT（仅设置 `RELEASE_REPO` 时需要） |

---

## 4. 一键发版与触发双端 OTA（30 秒）

每次需要发版时，仅需在仓库根目录执行：

```powershell
node scripts/bump-version.mjs 1.0.1
git add -A
git commit -m "chore(release): bump version to v1.0.1"
git tag -a v1.0.1 -m "Release v1.0.1"
git push origin main --follow-tags
```

推送 `v*.*.*` Tag 后，`.github/workflows/release.yml` 自动并行构建：
- **Windows**：签名 MSI/NSIS 安装包 + `latest.json`
- **Android**：签名 Release APK + 计算 SHA-256 + `android-latest.json`

---

## 5. 弱网环境镜像加速（可选）

双端应用设置页均提供 **「更新源镜像前缀（可选）」** 输入框（如自建 Cloudflare Worker 反代或公共 GitHub Releases 加速前缀 `https://gh-proxy.example.com/`）。留空时直连 `https://github.com/<owner>/<repo>/releases/latest/download/`；填写后自动拼接前缀下载 `latest.json`、`android-latest.json` 及安装包，Android 端下载完毕仍强制校验原始 `android-latest.json` 中的 SHA-256 哈希，确保完整性与安全。
