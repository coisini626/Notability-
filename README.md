# 墨记 iOS

手写笔记 App（iPhone / iPad），用 [Capacitor](https://capacitorjs.com) 把网页版打包成原生 App。

## 功能

- 钢笔（Apple Pencil 压感）、荧光笔、橡皮擦、套索、文字、形状
- 检测到 Apple Pencil 后自动防误触：只有笔能写，手指滚动和双指缩放
- 横线 / 方格 / 点阵 / 康奈尔纸张，导入 PDF 和图片批注
- **手写转印刷体**：套索圈住手写字 →「转为文字」。使用 iOS 自带的 Vision 文字识别，完全离线，支持简体、繁体中文和英文
- 导出页面为 PNG、备份 / 恢复全部笔记（通过系统分享面板存到「文件」或 iCloud Drive）

笔记保存在本机。删除 App 会删除笔记，请定期用「备份全部」导出。

## 构建 .ipa

每次推送到 `main`，GitHub Actions 会在 macOS 上自动构建，产物在：

- 仓库的 **Releases** 页面：`Moji-unsigned.ipa`
- 或 Actions 运行记录里的 artifact

也可以在 Actions 页面选 “Build iOS IPA” → “Run workflow” 手动构建。

## 安装到 iPhone / iPad

苹果要求 App 必须签名才能安装。生成的是 **未签名** 的 .ipa，选一种方式签名安装：

1. **Sideloadly**（Windows / Mac，最简单）：下载 Sideloadly，用数据线连接设备，拖入 .ipa，登录你的 Apple ID 即可。
   免费 Apple ID 签名的 App 7 天后过期，需要重新安装（笔记不会丢）。
2. **AltStore**：类似，可以在设备上自动续签。
3. **付费 Apple 开发者账号**（每年 99 美元）：签名一年有效，可以用 TestFlight 或 Ad Hoc 分发。
   在 Mac 上 `npm ci && npm run sync`，用 Xcode 打开 `ios/App/App.xcodeproj`，在 Signing & Capabilities 里选你的 Team，然后 Product → Archive。

安装后第一次打开，如果提示“未受信任的开发者”：设置 → 通用 → VPN 与设备管理 → 信任你的 Apple ID。
iOS 16 及以上还需要打开：设置 → 隐私与安全性 → 开发者模式。

## 本地开发

需要 Node 24+。

```bash
npm ci
npm run sync        # 把 src/index.html 复制到 www/ 并同步到 ios/
```

- `src/index.html`：整个 App（单文件网页）
- `plugins/handwriting`：原生插件（Vision 手写识别 + 分享面板）
- `ios/`：Xcode 工程
