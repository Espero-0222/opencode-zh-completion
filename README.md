# OpenCode 桌面端简体中文补全插件

[![CI](https://github.com/Espero-0222/opencode-zh-completion/actions/workflows/ci.yml/badge.svg)](https://github.com/Espero-0222/opencode-zh-completion/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![OpenCode Desktop](https://img.shields.io/badge/OpenCode%20Desktop-2.5.1-blue.svg)](https://github.com/Espero-0222/opencode-zh-completion)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-339933.svg)](https://nodejs.org/)

面向 **OpenCode Desktop 2.5.1（Windows / Electron）** 的 GUI 插件，用于补全客户端内置简体中文语言包缺失的界面文本。插件只在应用语言为简体中文时生效；未命中语言包的文本自动保留英文原文，不影响繁体中文及其他语言用户。

仓库地址：<https://github.com/Espero-0222/opencode-zh-completion>

## 这个插件解决什么问题

OpenCode Desktop 2.5.1 自带多语言框架，但内置简体中文语言包并不完整，共有 **1,043 个界面键**在中文环境下会回退显示英文；常用的 `@pixelqubed/opencode-extension-manager` 1.3.1 自身中文表也仅覆盖 164/464 个键，插件管理器（已安装/发现/来源/设置/策略/报告等）及 OpenDock 插件目录元数据在中文环境下还存在大量英文残留：

| 范围 | 数量 | 典型场景 |
| --- | ---: | --- |
| 应用 `app` 语言包 | 504 | 自动化、模型收藏/速度/优惠、导航与标签页分组、设置项、密钥、额度用量、命令面板、通知、后台运行提示、桌面原生菜单等 |
| 通用 `ui` 语言包 | 48 | 时间线活动、Code Mode 工具/模型调用、会话时间线通知、附件区、Markdown 媒体/代码块控制、MCP 应用占位、密钥卡片等 |
| 11 个内置插件语言包 | 491 | `browser` 399、`pairing` 30、`microsoft-office` 20、`goal` 10、`btw` 9、`file` 7、`updater` 7、`review` 5、`terminal` 2、`mcp-app` 1、`sources` 1 |
| 扩展管理器插件（`extension-manager`） | 300 | 已安装/发现页工具栏、筛选与排序、来源管理、版本策略、选项与设置表单、重启确认、报告、自关闭/卸载确认等全部缺失中文键 |
| OpenDock 目录元数据 | 3,571 | 13 个分类、3,555 条插件简介、3 个精选标题（使插件管理器中的分类与卡片简介显示官方中文） |
| 内嵌错误消息片段 | 43 | OpenDock 超时、来源不可达、HTTP/JSON/大小限制、配置与架构读取错误等（可嵌入已有中文模板中翻译） |

此外语言包补充了 4 条运行时拼装/组合文案（如 `Loaded` + `tools`），并有意保留 20 条品牌名、设备型号和格式串为原文。

**本插件的作用**：在不修改应用安装文件、不破坏原有功能/交互/样式的前提下，于运行时补全上述菜单、按钮、设置项、弹窗、提示（tooltip/toast）、错误信息、动态模板与原生菜单的中文显示；当文本未命中或应用切换到非简体中文时，退回/还原为应用原始文本。

完整盘点、内置插件分项覆盖、受保护区域和已知限制见 [COVERAGE.md](COVERAGE.md)。

## 功能特性

- **完整补全**：语言包收录 1,343 条界面键（应用 504 + 通用 UI 48 + 11 个内置插件 491 + 扩展管理器 300）+ 4 条组合文案 + 3,571 条 OpenDock 目录元数据 + 43 条内嵌错误片段；覆盖应用界面、通用 UI 组件、内置插件、扩展管理器（插件管理器）、插件目录卡片与 Electron 主进程菜单。
- **精确 + 模板匹配**：先按英文原文精确匹配，再按 `{{placeholder}}` 模板匹配并支持中英文占位符语序重排；不做模糊匹配。模板匹配带字面覆盖率与 token 约束，避免把长段第三方插件简介误判为模板；错误/原因/名称等占位符支持嵌套翻译。
- **动态界面支持**：通过 `MutationObserver` 监听文本节点、可翻译属性和 `<html lang>` 变化，启动时全量扫描一次，运行中持续翻译动态生成的弹窗、toast、tooltip 和列表项。
- **未命中回退**：不在语言包中的文本、品牌名、模型名、用户输入原样保留，不产生空文本或乱码；不会覆盖应用已有的正确译文。
- **仅简体中文生效**：门控 `document.documentElement.lang` 为 `zh-Hans` / `zh-CN` / `zh-SG` / `zh`；`en`、`ja`、`zh-Hant`（繁体）等语言下完全不处理 DOM，主进程菜单则通过 `oc_locale` Cookie 门控。
- **可逆语言切换**：记录每个被替换节点的 `{ 原文, 译文 }`；离开简体中文时还原原文，切回简体中文时重新翻译。
- **保护用户内容**：不翻译聊天消息、Markdown 正文、输入框/可编辑区、代码/差异/终端输出、工具输出、MCP 应用、附件文件名、会话/项目/分支/分组标题、密钥名、模型问题与待办内容等。
- **零侵入、零依赖、不联网**：仅替换文本节点与 `placeholder`、`title`、`aria-label`、`aria-description`、`aria-valuetext`、`alt` 和按钮类 `input` 的 `value`；不改 DOM 结构、事件、状态或 CSS；不修改 `app.asar`；不发起网络请求；运行时无第三方依赖。

## 环境要求与兼容性

- **目标应用**：OpenCode Desktop **2.5.1**（Windows / Electron）。`package.json` 声明 `engines.opencode >= 2.5.0`。
- **其他平台**：机制上基于 Electron DOM 与主进程 `Menu` API，但当前仅在 Windows 版 2.5.1 上验证。
- **开发/构建/测试**：Node.js **20 及以上**（无需安装依赖，仅使用 Node 内置模块）。本地验证环境为 Node.js v26.15.0，CI 覆盖 Node.js 20 / 22 / 24。

## 安装与启用

插件按 OpenCode GUI 插件规范加载，服务端入口为 `src/server.ts`，桌面端入口为 `dist/gui-experimental.cjs`（已内联语言包与运行时，开箱即用，无需 `npm install` 或构建）。

### 方式一：从 GitHub 获取源码或 Release（当前推荐）

```powershell
git clone https://github.com/Espero-0222/opencode-zh-completion.git C:\Tools\opencode-zh-completion
```

也可以直接在仓库页面 **Code → Download ZIP** 或下载 Releases 附件，解压到任意固定目录，例如 `C:\Tools\opencode-zh-completion`。

编辑 OpenCode 全局配置文件（Windows 通常为 `%USERPROFILE%\.config\opencode\opencode.json`，即 `C:\Users\<用户名>\.config\opencode\opencode.json`），在 `plugins` 数组中追加插件目录，**保留你已有的插件条目**：

```json
{
  "plugins": [
    "@pixelqubed/opencode-extension-manager",
    "oh-my-opencode-slim@3.0.9",
    "C:/Tools/opencode-zh-completion"
  ]
}
```

路径可使用正斜杠或 `file:` URL（空格编码为 `%20`，例如 `"file:///C:/Tools/opencode-zh-completion"`）。配置示例见 [config/opencode.plugins.example.json](config/opencode.plugins.example.json)。

保存后重启 OpenCode Desktop，并将应用语言设置为 **简体中文**。插件会随应用窗口启动，无需修改应用安装目录中的任何文件。

### 方式二：npm 包（发布后可用）

仓库已包含完整 npm 打包与发布配置；维护者按 [PUBLISHING.md](PUBLISHING.md) 发布后，用户可以：

```powershell
opencode plugin add opencode-zh-completion
```

或在 `opencode.json` 中写入 `"plugins": ["opencode-zh-completion@1.0.0"]`。当前仓库尚未发布到 npm，不写版本或使用 `@latest` 前请先确认 registry 上是否存在该包。

### 启用验证

重启后可在 **设置 → 实验** 页面看到原缺失文案已显示中文，例如 `模型收藏`、`新版 Code Mode 时间线`、`时间线中的媒体`、`新版提问界面`、`MCP 应用`、`模型角色`；侧边栏出现 `自动化`、`配对`。在 **设置 → 扩展 → 插件管理器** 中，已安装页应显示 `重启 OpenCode`、`搜索已安装插件`、`全部状态`、`配置顺序`、`全局配置`、`已为所有项目配置`，发现页应显示中文分类与插件简介，来源弹窗、版本策略、设置与报告弹窗也应全部为中文。将语言切换为 English 后，被替换文案应恢复英文；切回简体中文后重新显示中文。你的会话标题、消息正文、代码块和文件名应保持原文。插件名称、`OpenCode`/`OpenDock`/`MCP`/`Git`/`npm` 等产品名，以及 `V2`/`V1 + V2` 等技术版本标记按惯例保留原文。

## 工作原理

应用自身已有 i18n 框架，但 GUI 插件无法直接改写应用共享的 i18n 字典，因此采用运行时渲染层替换：

1. **中文语言门控**：仅当 `document.documentElement.lang` 为简体中文时激活；繁体中文（`zh-Hant`）及其他语言完全不处理 DOM。
2. **DOM 翻译**（`src/runtime/dom.cjs`）：启动时全量扫描并用 `MutationObserver` 监听文本节点、界面属性和 `<html lang>` 变化；翻译文本节点及可翻译属性；跳过受保护的用户内容区域。
3. **主进程菜单翻译**（`src/runtime/native-menu.cjs`）：包装 Electron `Menu.buildFromTemplate`，按 `oc_locale` Cookie 判断语言，翻译内置浏览器右键菜单等原生菜单标签，保留 `role`、`click`、快捷键、`id` 和子菜单结构。
4. **翻译匹配与回退**（`src/runtime/translator.cjs`）：按英文原文建立映射，依次尝试精确匹配 → `{{placeholder}}` 模板匹配（按占位符名称替换，支持语序变化；错误/名称类占位符支持嵌套翻译）→ 内嵌错误片段替换 → 未命中保持原文。短模板受字面覆盖率与 token 约束，不会误伤长段插件简介或用户内容。
5. **语言切换还原**：记录被替换节点/属性的原文与译文；离开简体中文时还原英文原文，切回后重新翻译。
6. **零侵入**：仅替换文本内容与可翻译属性，不改 DOM 结构、事件监听、组件状态、CSS 类名或布局，因此原有功能、交互和样式保持不变。

## 项目结构

```text
opencode-zh-completion/
├── package.json                       插件清单（服务端入口 + gui-experimental 入口、仓库元数据）
├── LICENSE                            MIT 许可证
├── CHANGELOG.md                       版本更新日志
├── README.md                          本文件
├── COVERAGE.md                        覆盖范围、受保护区域与限制说明
├── PUBLISHING.md                      打包、离线分发与 npm 发布说明
├── config/
│   └── opencode.plugins.example.json  配置示例
├── locales/
│   └── zh-Hans.json                   完整语言包（1,343 条界面键 + 3,571 条目录元数据 + 43 条错误片段 + 4 条组合文案）
├── src/
│   ├── server.ts                      服务端插件入口（仅注册插件 id）
│   └── runtime/
│       ├── translator.cjs             语言包编译、精确/模板匹配、占位符重排
│       ├── dom.cjs                    渲染进程 DOM 翻译、用户内容保护、语言切换还原
│       ├── native-menu.cjs            主进程 Electron 菜单标签翻译
│       └── entry.cjs                  插件 setup()/main() 装配入口
├── dist/
│   └── gui-experimental.cjs           自包含 GUI 插件包（由 scripts/build.cjs 生成）
├── scripts/
│   └── build.cjs                      零依赖打包脚本
├── test/                              单元测试（Node 内置 node:test）
└── .github/
    └── workflows/
        └── ci.yml                     GitHub Actions 测试工作流
```

## 本地开发与测试

环境：Node.js 20+，无需 `npm install`。

```powershell
# 重新生成 dist/gui-experimental.cjs
npm run build
# 等价于：node scripts/build.cjs

# 运行全部单元测试（18 项）
npm test
# 等价于：node --test test/*.test.cjs
```

若系统没有 `npm`，也可以直接用 `node` 执行同样命令。

测试覆盖：

- 语言包 1,343 条键与 3,571 条目录元数据全部可被精确或模板翻译命中，占位符集合一致，无同源冲突；
- 4 条组合文案、43 条内嵌错误片段、受保护区域校验；
- 插件管理器界面（已安装/发现/来源/策略/设置等）、OpenDock 分类与简介、错误片段嵌套翻译，以及短模板不误伤长段英文简介的回归测试；
- DOM 翻译、动态文本/属性更新、非中文不激活、`lang` 切换还原、用户内容保护；
- 打包后的 `dist/gui-experimental.cjs` 可被 `gui-experimental` 入口求值并正常 `setup()`；
- 主进程菜单翻译的简体中文门控、结构保留、语言切换与清理；
- `package.json` 导出路径、示例配置有效性。

> `dist/gui-experimental.cjs` 是生成文件，请勿手工编辑。修改语言包或 `src/runtime/*.cjs` 后必须重新构建；`npm pack` 前也应确认产物为最新版本。

## 扩展语言包

`locales/zh-Hans.json` 按应用键组织，每条包含英文原文 `en` 与中文译文 `zh`：

```json
{
  "app": {
    "automations.title": { "en": "Automations", "zh": "自动化" }
  },
  "ui": {
    "ui.secret.save": { "en": "Save", "zh": "保存" }
  },
  "plugins": {
    "browser": {
      "external.reveal": { "en": "Show file in folder", "zh": "在文件夹中显示文件" }
    },
    "extension-manager": {
      "browse.findInstalled": { "en": "Search installed plugins", "zh": "搜索已安装插件" }
    }
  },
  "catalogue": {
    "categories": { "Auth & Credentials": "认证与凭证" },
    "descriptions": { "Plugin description...": "插件简介……" },
    "titles": { "Extension Manager": "扩展管理器" }
  },
  "fragments": [
    { "en": "{{source}} did not answer within {{seconds}} s.", "zh": "{{source}} 在 {{seconds}} 秒内没有响应。" }
  ],
  "supplements": [
    { "en": "Loaded", "zh": "已加载", "reason": "..." }
  ]
}
```

新增或修正译文后执行 `npm run build` 重新生成 `dist/gui-experimental.cjs`，再运行 `npm test`。新增条目必须保持 `{{placeholder}}` 名称与英文原文一致且集合相同；同一英文原文不能对应多个不同中文译文；拆分/拼接文案放入 `supplements`；可嵌入已有中文句子的英文错误使用 `fragments`；第三方目录元数据按英文原文放入 `catalogue`（按字面量精确匹配）。应用升级后新增的未译文案会自动按“未命中回退原文”处理，不影响正常使用。

## 打包与发布

- **本地打包 / 离线分发 / npm 发布 / GitHub Release / 回滚**：见 [PUBLISHING.md](PUBLISHING.md)。
- **覆盖范围、内置插件分项统计、受保护区域、已知限制与故障排查**：见 [COVERAGE.md](COVERAGE.md)。
- **版本变更**：见 [CHANGELOG.md](CHANGELOG.md)。

## 隐私与安全

- 插件不包含遥测、不发起任何网络请求、不收集或上传用户数据。
- 不读写密钥内容；受保护区域中的密钥名、会话标题和消息内容不会被修改。
- 不修改应用安装文件（`app.asar`）或全局配置；卸载时从 `opencode.json` 的 `plugins` 移除对应路径并重启应用即可。
- 发现安全问题可通过仓库 [Issues](https://github.com/Espero-0222/opencode-zh-completion/issues) 反馈；请勿在公开 Issue 中粘贴 Token 或私人日志。

## 贡献

欢迎提交 Issue 反馈漏翻文案、错译或兼容性问题，也欢迎 Pull Request：

1. Fork 并创建分支；
2. 修改 `locales/zh-Hans.json` 或 `src/runtime/`；
3. 执行 `npm run build && npm test` 确保 18 项测试通过；
4. 在 PR 中说明 OpenCode 版本、界面位置及变更内容。

## 许可证

本项目基于 [MIT License](LICENSE) 开源。
