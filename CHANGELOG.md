# 更新日志

本项目遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [1.0.1] - 2026-12-16

### 修复与补全

- **插件管理器全量汉化**：补齐 `@pixelqubed/opencode-extension-manager` 1.3.1 中文表缺失的 300 个键（已安装/发现页、筛选排序、来源管理、版本策略、选项/设置、重启确认、插件报告、自关闭/卸载确认等）。
- **OpenDock 目录元数据中文化**：新增 `catalogue` 语言包区，收录 13 个分类、3,555 条插件简介与 3 个精选标题（官方 `locale=zh` 译文 + 20 条中文清理覆盖），插件管理器卡片简介与分类不再显示大段英文。
- **内嵌错误消息翻译**：新增 43 条 `fragments`，支持 OpenDock 超时、来源不可达、HTTP/JSON/大小限制、配置与架构读取等错误嵌入已有中文模板（如 `显示 6小时前 保存的副本：OpenDock 在 15 秒内没有响应。`）。
- **模板误匹配修复**：为短模板增加字面覆盖率与 token 约束，修复 `{{active}} of {{count}}`、`{{event}} from {{server}}` 等模板误匹配长段插件简介、产生中英混杂文本的问题；错误/原因/名称占位符支持嵌套翻译。
- **兼容性调整**：统一 `Desktop` 译文为“桌面界面”、`Required` 为“必填”；`moreFor` 等操作提示中的插件名可嵌套翻译；新增回归测试，测试总数 18 项。

## [1.0.0] - 2026-12-16

首个公开版本，面向 **OpenCode Desktop 2.5.1（Windows / Electron）**。

### 新增

- **简体中文补全语言包**：`locales/zh-Hans.json` 收录 1,043 条应用缺失键，并补充 4 条源码拼接/组合文案（`supplements`）。
- **运行时 DOM 翻译**：`src/runtime/dom.cjs` 扫描并监听文本节点与可翻译属性，覆盖菜单、按钮、设置项、弹窗、提示、错误信息及动态文案。
- **Electron 主进程菜单翻译**：`src/runtime/native-menu.cjs` 在简体中文环境下翻译原生菜单标签，保留菜单结构、角色、回调与快捷键。
- **模板与占位符匹配**：`src/runtime/translator.cjs` 支持精确匹配、`{{placeholder}}` 模板匹配与占位符重排。
- **原文回退与语言隔离**：仅简体中文（`zh-Hans` / `zh-CN` / `zh-SG` / `zh`）生效；未命中文本保持英文原文；切换离开简体中文时还原原文，不影响其他语言用户。
- **用户内容保护**：不翻译聊天消息、Markdown 正文、输入框、代码/差异/终端输出、会话与项目标题、密钥名等用户内容。
- **零依赖构建与测试**：`scripts/build.cjs` 生成自包含 `dist/gui-experimental.cjs`；16 项 Node 内置测试覆盖语言包、DOM、主进程菜单与打包产物。
- **项目文档与工程配置**：README、COVERAGE、PUBLISHING、CHANGELOG、MIT LICENSE、GitHub Actions CI。

### 覆盖统计

| 范围 | 缺失键 |
| --- | ---: |
| `app` 应用界面 | 504 |
| `ui` 通用 UI 组件 | 48 |
| 11 个内置插件 | 491 |
| **合计** | **1,043** |

内置插件明细：`browser` 399、`pairing` 30、`microsoft-office` 20、`goal` 10、`btw` 9、`file` 7、`updater` 7、`review` 5、`terminal` 2、`mcp-app` 1、`sources` 1。另有 20 条品牌名、设备型号或格式串保持原文。

### 验证

- Node.js v26.15.0 本地执行 16 项单元测试全部通过。
- 在 OpenCode Desktop 2.5.1 简体中文界面中实际重启验证：设置 → 实验页面及侧边栏缺失文案正确显示中文，用户会话标题等受保护内容保持原文。
- `npm pack --dry-run` 文件清单校验通过。

[1.0.1]: https://github.com/Espero-0222/opencode-zh-completion/releases/tag/v1.0.1
[1.0.0]: https://github.com/Espero-0222/opencode-zh-completion/releases/tag/v1.0.0
