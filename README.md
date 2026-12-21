# antigravity-zh-cn-launcher

为 Google Antigravity 桌面客户端开启**内置简体中文界面**的 Windows 启动器。

不修改 `Antigravity.exe`、`app.asar`、`language_server.exe`，不破坏代码签名；通过仅监听 `127.0.0.1` 的 CDP 在页面脚本执行前注入运行配置，并提供右下角「中文 / EN」浮窗与一键恢复英文入口。

![浮窗预览](docs/widget-preview.png)

## 特性

- **使用官方内置中文资源**：依赖 `language_server` 内置的 `i18n/zh-CN.json` 与 `enable-i18n` 标志。
- **零侵入客户端**：不写安装目录，不改 `app.asar`，不修改二进制文件。
- **仅本机 CDP**：调试端口固定 `19222`，只监听 `127.0.0.1`。
- **右下角中英浮窗**：Shadow DOM 隔离，不污染宿主页面；点击立即高亮并切换，无需重启客户端。
- **无缝过渡**：切换前抓取旧界面快照，新页面加载期间保留旧界面，新界面就绪后交叉淡入，消除黑屏与空白帧。
- **一键恢复英文**：桌面独立快捷方式，恢复原始 `app_storage.json` 标志并启动默认英文入口。
- **失败自动回滚**：启动前校验签名与中文资源；启动或注入失败时恢复配置并按默认参数重启英文版。
- **零第三方依赖**：仅使用 Node.js 内置模块与原生 WebSocket / fetch。

## 工作原理

1. 启动前备份 `%APPDATA%\Antigravity\app_storage.json`，写入：

   ```json
   "jetski.developer.customFlagOverrides": "{\"enable-i18n\":true}"
   ```

2. 以 `--remote-debugging-port=19222 --remote-debugging-address=127.0.0.1` 启动 Antigravity。
3. 通过 CDP `Page.addScriptToEvaluateOnNewDocument` 在页面脚本执行前注入：

   ```js
   window.__APP_CONFIG__.devMode = true;
   window.__APP_CONFIG__.locale = 'zh-CN';
   window.APP_CONFIG.devMode = true;
   window.APP_CONFIG.locale = 'zh-CN';
   ```

   注入脚本使用属性拦截器，把服务端随后写入的 `window.__APP_CONFIG__` 合并并强制覆盖 `devMode` 与 `locale`。

4. 启动器守护进程保持 CDP 会话，页面重载或新建窗口后自动重新注入。
5. 浮窗写入 `sessionStorage` 偏好并通知守护进程；守护进程抓取旧界面截图、注册带快照的切换脚本并重载，新界面就绪后淡出快照。

## 环境要求

- Windows 10 / 11
- Google Antigravity 桌面版（已在 **2.41.3 / Electron 44.9.1** 上验证）
- Node.js 18+（已在 Node 22 与 Node 26 上验证）
- Windows PowerShell 5.1（仅安装脚本用于创建快捷方式）

> 当前仅支持 Windows。macOS 未在本次实现与验证范围内。

## 安装

```powershell
git clone https://github.com/hayes-hz/antigravity-zh-cn-launcher.git
cd antigravity-zh-cn-launcher
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

安装脚本会：

- 将 `src/antigravity-locale.js` 复制到 `%APPDATA%\Antigravity\zh-cn-launcher\`；
- 在桌面创建 `Antigravity 中文.lnk` 与 `Antigravity 恢复英文.lnk`；
- 不修改 Antigravity 安装目录。

如果 `node.exe` 不在 `PATH` 中，可显式指定：

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1 -NodePath "D:\System\Node.js\node.exe"
```

安装完成后，请先完全退出正在运行的 Antigravity，再双击桌面 **Antigravity 中文**。

## 使用

| 入口 | 行为 |
|---|---|
| 桌面 `Antigravity 中文` | 写入 `enable-i18n` 标志，仅本机 CDP 注入并启动中文界面 |
| 右下角 `中文 / EN` 浮窗 | 即时切换界面语言；切换过程保留旧界面快照并交叉淡入 |
| 桌面 `Antigravity 恢复英文` | 恢复原始 `app_storage.json` 标志，移除调试端口并启动默认英文版 |

说明：

- 浮窗语言偏好保存在 `sessionStorage`，本次会话内重载保持；重新启动中文入口默认回到中文。
- 若 Antigravity 已由原始快捷方式启动且未开启调试端口，中文启动器会提示先完全退出，避免强制结束未保存会话。
- 中文启动器运行期间会保留一个最小化的 Node 守护进程；Antigravity 退出后自动结束。

## 卸载

先完全退出 Antigravity，然后执行：

```powershell
powershell -ExecutionPolicy Bypass -File .\uninstall.ps1
```

卸载脚本会恢复原始 `app_storage.json` 标志、删除桌面快捷方式与 `%APPDATA%\Antigravity\zh-cn-launcher\`。

## 验证结果

在 Windows + Antigravity 2.41.3 上实测：

| 项目 | 结果 |
|---|---|
| 中文界面 | `lang=zh-CN`，`devMode=true`，`locale=zh-CN`，可见中文导航与设置 |
| 浮窗 | Shadow DOM 挂载，`中文` / `EN` 高亮切换正常 |
| 切换耗时 | 点击到新界面就绪约 **595 ms** |
| 过渡连续性 | 逐帧录屏 235 帧，空白低方差帧 **0**，近黑像素帧 **0** |
| CDP 监听 | 仅 `127.0.0.1:19222` |
| 恢复英文 | 标志移除，`lang=en`，`devMode=false`，不加载浮窗与调试端口 |
| 客户端完整性 | 签名 `Valid`；`Antigravity.exe` / `app.asar` / `language_server.exe` 哈希与初始一致 |

更完整记录见 [docs/VERIFICATION.md](docs/VERIFICATION.md)。

## 目录结构

```text
antigravity-zh-cn-launcher/
├── src/
│   └── antigravity-locale.js   # 启动器、CDP 注入、浮窗、恢复与回滚
├── docs/
│   ├── widget-preview.png      # 右下角浮窗局部预览
│   └── VERIFICATION.md         # 验证记录
├── install.ps1                 # 安装并创建桌面快捷方式
├── uninstall.ps1               # 恢复配置并清理
├── LICENSE
└── README.md
```

## 已知边界

- 仅支持 Windows；未验证 macOS 与 Linux。
- 浮窗切换通过重载页面应用内置语言包，切换过程约 0.6 秒；旧界面快照会保留至新界面就绪。
- 官方中文词库未覆盖的内容（例如首页部分引导建议卡片）仍会显示英文。
- Antigravity 大版本更新后，若 `language_server` 中文资源路径或 `app_storage` 键名变化，需要重新适配。
- 首次运行会在 `%APPDATA%\Antigravity\zh-cn-launcher\backup\` 保留原始 `app_storage.json` 备份；恢复英文只还原 `jetski.developer.customFlagOverrides`，不覆盖其他用户设置。

## License

[MITNC-1.0](LICENSE)
