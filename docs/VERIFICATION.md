# 验证记录

测试日期：2026-12-18  
环境：Windows，Antigravity 2.41.3（Electron 44.9.1），Node.js 26.7.0

## 1. 中文界面

- 页面语言：`document.documentElement.lang = zh-CN`
- 运行配置：`window.__APP_CONFIG__ = { devMode: true, locale: "zh-CN", appVersion: "2.41.3" }`
- 别名配置：`window.APP_CONFIG = { devMode: true, locale: "zh-CN" }`
- 浮窗节点：`#agy-locale-switcher-root` 存在，`中文` 按钮高亮
- 可见中文：新建对话、自动化、插件、空闲、设置、随时提问、本地检出

## 2. 浮窗切换与过渡

操作：点击右下角 `EN`，等待英文界面就绪；再点击 `中文` 切回。

| 指标 | 结果 |
|---|---|
| 点击后按钮反馈 | 立即切换高亮并脉冲提示 |
| 点击到新界面就绪 | 595 ms |
| 逐帧录屏总帧数 | 235 |
| 空白低方差帧（方差 < 8） | 0 |
| 近黑像素帧（最大通道 < 35 的像素占比 > 5%） | 0 |
| 最大近黑像素占比 | 0.0% |

过渡机制：点击时由守护进程抓取旧界面 JPEG 快照（约 121 KB），新页面加载期间以固定定位快照覆盖内容区；新页面 `#root` 出现子节点后 30 ms 开始 120 ms 淡出。旧界面保持可见，新界面就绪后交叉淡入。

## 3. 恢复英文

通过桌面「Antigravity 恢复英文」执行后：

- `app_storage.json` 中 `jetski.developer.customFlagOverrides` 已移除；
- 默认入口页面 `lang=en`、`devMode=false`、`window.APP_CONFIG` 不存在；
- 不监听 `19222` 端口，不注入浮窗；
- 界面文本为 `New Conversation / Automations / Plugins / Settings`。

## 4. 监听与安全

- CDP 监听地址：`127.0.0.1:19222`（`netstat` 核对无 `0.0.0.0` 或 IPv6 监听）
- 启动前校验 `Antigravity.exe` 的 Authenticode 状态必须为 `Valid`
- 启动前校验 `language_server.exe` 内包含 `i18n/zh-CN.json`
- 失败回滚：结束异常实例，恢复原始 `app_storage.json` 标志，按无调试参数重启英文版

## 5. 客户端完整性

| 文件 | 校验值 | 结果 |
|---|---|---|
| `Antigravity.exe` 签名 | Google LLC，`Valid` | PASS |
| `Antigravity.exe` SHA-256 | `81222914F2770FA3EAEAFFB1B9916D263B6944B8174BDB93D9D6F1CBD6FA741D` | 与初始一致 |
| `resources\app.asar` SHA-256 | `0F68C477CC8F4E2BDFB4B34C1466D6FF00E100C19FCF381496CF756DE1233048` | 与初始一致 |
| `resources\bin\language_server.exe` SHA-256 | `8A6C1FC4B3CAB2CE7434754800C03411153FACDD9E573E26F43A14E2C0CAA196` | 与初始一致 |
