# 覆盖范围说明

统计基线：OpenCode Desktop **2.5.1**（Windows / Electron）。通过对比应用自带的英文语言包与现有中文语言包，并提取源码中的界面渲染逻辑，得到缺失清单；插件语言包覆盖全部缺失键。

## 1. 缺失文本盘点与补全覆盖

| 范围 | 缺失键数 | 语言包位置 | 说明 |
| --- | ---: | --- | --- |
| 应用 `app` 语言包 | 504 | `locales/zh-Hans.json` → `app` | 自动化、模型收藏/速度/优惠、导航与标签页分组、设置项、密钥、额度用量、深链打开确认、桌面后台运行提示、命令面板、通知/任务栏徽标等 |
| UI `ui` 语言包 | 48 | `locales/zh-Hans.json` → `ui` | 时间线活动（Code Mode 工具/模型调用/脚本）、会话时间线通知、提示词附件区、Markdown 媒体/代码块控制、MCP 应用占位、消息换行、密钥卡片与状态等 |
| 内置插件（11 个） | 491 | `locales/zh-Hans.json` → `plugins` | 现有中文语言包完全缺少这些插件的词条，中文环境下原先全部显示英文 |
| 扩展管理器插件（`extension-manager` 1.3.1） | 300 | `locales/zh-Hans.json` → `plugins["extension-manager"]` | 其自身中文表仅 164/464 键，补齐剩余 300 个键，覆盖插件管理器已安装/发现页、筛选排序、来源、策略、选项/设置、重启、报告、自关闭/卸载确认等 |
| OpenDock 目录元数据 | 3,571 | `locales/zh-Hans.json` → `catalogue` | 13 个分类标签、3,555 条插件简介、3 个精选标题（使用 OpenDock 官方 `locale=zh` 译文并补充 20 条中文清理覆盖） |
| 内嵌错误消息片段 | 43 | `locales/zh-Hans.json` → `fragments` | OpenDock/来源/HTTP/JSON/大小/配置/架构等错误句子，支持嵌入扩展管理器已有中文模板或组合错误中翻译 |
| **合计** | **1,343 条界面键** | — | 另有 4 条组合文案补充、3,571 条目录元数据、43 条错误片段 |

内置插件分项：

| 插件 | 缺失键数 | 主要界面覆盖 |
| --- | ---: | --- |
| `browser` | 399 | 地址栏/搜索/页面查找、检查与页面评论、视口与设备预设、历史记录、扩展管理与兼容性提示、登录信息/历史记录导入、网站权限提示（摄像头/麦克风/位置/通知/剪贴板）、基础认证与离开页面确认、站点设置、浏览器数据清除、下载/打开链接/缩放、内置网页右键菜单、错误页与各种失败提示、产物/预览恢复错误等 |
| `pairing` | 30 | 设备配对、远程访问设置、二维码/链接复制、屏幕保持活跃、配对地址校验与错误提示等 |
| `microsoft-office` | 20 | 分页/幻灯片/工作表计数、页码与幻灯片标签、演讲者备注、渲染失败与复制失败错误等 |
| `goal` | 10 | 目标执行中/已暂停/已达成状态、暂停/恢复/清除/忽略按钮等 |
| `btw` | 9 | `/btw` 附带提问命令、标签页标题、未读与重试/复制/错误提示等 |
| `file` | 7 | 文件活动标签、Windows 终端打开项、文件预览不可用/工作区外提示、评论发送/引导/排队等 |
| `updater` | 7 | 自动检查更新、退出时安装更新、不可用与说明文案等 |
| `review` | 5 | 文件列表无更改/不可用提示、评论发送/引导/排队等 |
| `terminal` | 2 | 终端链接打开确认与按钮 |
| `mcp-app` | 1 | MCP 应用标签页标题 |
| `sources` | 1 | 来源标签页计数 |
| **合计** | **491** | — |

应用侧主要补全分组（按缺失键来源）：

- `navigation.*`（布局、标签页位置、分组方式、行详情、显示范围、行操作、自动归档、状态、分区标题、分组标签等）与 `tabs.groups.*`、`sidebar.recent.*`；
- `settings.*`（通用设置、外观主题搜索、实验功能、模型/标题模型、提供商账户移除与断开、密钥管理、角色模型、时间线换行、快捷键、帮助与反馈等）；
- `model.presets.*`、`model.speed.*`、`dialog.model.*`、`provider.connect.*`（收藏与优惠、速度档位、用量限制、Console 登录/API Key 连接、账户管理）；
- `automations.*`（列表、状态、触发器、动作、运行详情、删除确认、修复提示词等）；
- `session.*`（队列引用、问题编号与最少/最多选择、新会话位置、复制菜单、任务栏徽标等）；
- `desktop.*`（摄像头用途、后台运行提示）、`deepLink.open.*`、`usage.go.*`、`project.*`、`workspace.*`、`command.*`、`toast.*`、`common.*` 等。

## 2. 翻译机制与回退

1. **精确匹配**：运行时 DOM 中出现的英文整段文本（去除首尾空白后）在语言包中有精确译文时直接替换，保留原有前后空白。
2. **模板匹配**：对包含 `{{name}}`、`{{count}}`、`{{date}}`、`{{time}}`、`{{provider}}` 等占位符的词条编译为锚定正则。运行时按占位符名回填译文，因此中英文语序不同也能正确翻译（例如 `Your sign-in will be removed and {{count}} providers from {{workspace}} will no longer be available.` → `你的登录将被移除，来自 {{workspace}} 的 {{count}} 个提供商将不再可用。`）。模板按字面文本长度优先，避免 `Every day at {{time}}` 被更宽泛的 `Every {{days}} at {{time}}` 抢先匹配。
   - **短模板防误伤**：字面文本不足 24 字符且不含自由文本占位符的模板，必须满足字面覆盖率 ≥ 18%，且 `host`/`site` 占位符不得包含空白；防止 `{{active}} of {{count}}`、`{{event}} from {{server}}`、`Sign in to {{host}}` 等短模板误匹配长段插件简介并产生中英混杂文本。
   - **嵌套占位符翻译**：`error`/`errors`/`reason`/`detail`/`message`/`name` 占位符的值会递归尝试翻译，使“中文模板 + 英文错误/插件名”组合（如 `部分来源未响应：OpenDock did not answer within 15 s.` 或 `More actions for Extension Manager`）整体显示中文。
3. **未命中回退**：语言包未收录的文本返回“不处理”，DOM 保持应用渲染的原文；不使用模糊匹配、不拆分普通英文单词、不生成机器翻译。非中文语言环境完全不会执行替换；简体中文下未命中的新文案也按英文原文显示，不会出现空白或报错。
3.1 **内嵌错误片段**：扩展管理器已有中文模板可能在 `{{error}}` 位置插入服务端英文错误（如 OpenDock 超时、来源不可达、HTTP 失败、JSON/目录格式错误）。`fragments` 中的模板以非锚定方式在文本中查找并替换这些错误句子；完整错误文本同样可整句精确匹配。
4. **组合文案补充**：源码中少数界面将译文按标记拆成多个文本节点或与其他值拼接，额外在 `supplements` 中补充 4 条：
   - `Loaded` → `已加载`、`tools` → `工具`（`ui.timeline.codemode.loadedTools` 按占位符拆分后的前后片段）；
   - `All speeds · {{keys}}` → `所有速度 · {{keys}}`（模型收藏速度按钮的 `title`）；
   - `Searched tools {{query}}` → `已搜索工具 {{query}}`（Code Mode 搜索工具的 `aria-label`）。
5. **有意保持不变的品牌/格式条目**：共 20 条，内容为品牌名、设备型号、格式串或 URL 示例，保持原样不替换：`Go`、`Flex`、`OpenCode Console`、`{{provider}} · {{account}}`、`×{{count}}`、`Samsung Galaxy S26`、`Samsung Galaxy A55`、`iPhone 18 Pro`、`iPhone SE`、`iPhone 16`、`iPhone 17 / 18 Max`、`iPhone 17e`、`Pixel 10`、`Pixel 9 Pro Fold`、`iPad / iPad Air 11″`、`iPad mini`、`iPad Pro 13`、`Surface Pro 10`、`/btw`、`https://computer.example.com`。
6. **插件管理器与 OpenDock 目录补充说明**：
   - 已安装/发现页的全部界面文案（按钮、筛选器、排序、分类、搜索占位符、状态标签、卡片操作提示、错误横幅）均来自 `extension-manager` 缺失中文键与 `fragments`；分类与插件简介来自 `catalogue` 的精确映射。
   - 目录元数据覆盖 OpenDock 当前 `locale=zh` 返回的全部 3,853 个插件中的可译条目（3,555 条唯一英文简介；其余条目本身为中文或已含中文，另有 20 条双语/英文简介做了中文清理覆盖）。
   - 产品/品牌专名（`OpenCode`、`OpenDock`、`MCP`、`Git`、`npm`、`TTFT` 等）、第三方插件名称（如 `Open Artifacts`、`Loop`、`Cursor Opencode Provider`）以及版本标记 `V2`、`V1 + V2` 按官方中文本地化惯例保留；插件管理器自身的 `Extension Manager` 卡片标题与本地 `Zh Completion` 卡片标题分别显示为“扩展管理器”“中文补全”。
   - OpenDock 目录未来新增插件或修改英文简介时，若 `catalogue` 未命中则回退显示英文原文，不会误用模板或产生乱码；可重新生成 `catalogue.descriptions` 后构建发布。

## 3. 不翻译的内容（保护用户数据与原始功能）

DOM 层对以下区域及其子树不替换文本和属性，避免误翻聊天内容、代码、终端输出、文件名或用户自定义名称：

- **用户/模型对话内容**：`[data-component="user-message"]`、`[data-slot="user-message-body"]`、`[data-slot="user-message-text"]`、`[data-component="markdown"]` 正文（仅允许其内部 `data-slot="markdown-*"` 的复制/换行/图表等 UI 控件）、`[data-slot="text-part-body"]`、`[data-slot="session-turn-message-content"]`、`[data-slot="session-turn-assistant-content"]`、`[data-slot="session-turn-thinking-row"]`；
- **输入与可编辑区域**：`[contenteditable]`（非 `false`）、`[data-component="composer-editor"]`、`[data-component="inline-input"]`、`textarea`；输入框的值不翻译，仅翻译其 `placeholder`/`title`/`aria-label` 等 UI 提示属性（按钮类 `input` 的 `value` 除外）；
- **代码、差异与工具输出**：`pre`、`code`、`kbd`、`samp`、`svg`、`[data-component="bash-output"]`、`[data-component="tool-output"]`、`[data-component="exa-tool-output"]`、`[data-component="apply-patch-file-diff"]`、`[data-component="apply-patch-tool"]`、`[data-component="diff-changes"]`、`[data-component="edit-content"]`、`[data-component="write-content"]`、`[data-component="tool-error-card-content"]`、`[data-slot="bash-pre"]`、`[data-slot="bash-command"]`、`[data-slot="bash-result"]`、`[data-slot="execute-tool-output"]`、`[data-slot="execute-tool-call-args"]`、`[data-slot="execute-tool-call-input"]`、`[data-slot="execute-details-source"]`、`[data-slot="codemode-params-json"]`、`[data-slot="codemode-inline-args"]`、`codemode-inline-arg`/`-key`/`-val`、`apply-patch-*` 文件名/变更内容、`[data-slot="file-counts-filename"]`、`[data-slot="file-counts-directory"]`、`[data-slot="exa-tool-link"]`、`[data-slot="webfetch-link-text"]` 等；
- **终端与嵌入式应用**：`[data-component="terminal"]`、`[data-component="mcp-app"]`、终端/Shell 活动命令与输出（`session-activity-shell-*`）、终端标签标题；
- **用户自定义标题与名称**：侧边栏/标签页会话标题（`navigation-row-title`、`tab-title`、`mobile-tab-title`、`session-title-child`、`session-title-ancestors`、`home-session-title`、`home-session-labels`）、会话位置/工作区路径（`session-location-trigger`、`session-location-path/project/worktree`、`location-path`）、项目名（`home-row-label`、`sidebar-project-row`、`project-avatar-label`）、分支与元信息（`navigation-row-branch-name`、`navigation-row-line/meta` 中的 `dir="auto"`/`sr-only` 名称）、标签分组名、附件与上传文件名（`attachment-card-*`、`user-message-attachments`、`upload-row-*`、`composer-context-file`）；会话标签弹层中的标题/项目/路径行（`session-tab-popover` 的 `title`/`project`/`row`）；
- **密钥、问题、目标与待办内容**：`secret-dock-name`、`transcript-secret-name`、`question-text/option/answer-item/answer-text`、`goal-objective/goal-reason`、`session-todo-text`、来源标签文本、时间线事件标题等；
- **应用自身已完成翻译的文案**：语言包只补充缺失键；已有中文译文（包括译文中的术语选择，例如 `Shell`、`Prompt` 等）保持应用原样，不通过插件二次覆盖。

## 4. 语言环境隔离与还原

- 激活条件严格限定为简体中文：`document.documentElement.lang` 匹配 `zh`、`zh-Hans`、`zh-CN`、`zh-SG`（兼容下划线与大小写）。`zh-Hant`、`zh-TW`、`zh-HK`、`zh-MO`、`zht`、`en`、`ja` 等一律不翻译。
- 监听 `<html lang>` 属性变化：
  - 英文/繁体 → 简体中文：全量扫描并翻译当前 DOM，之后通过 `MutationObserver` 增量处理新增节点、文本更新和属性更新；
  - 简体中文 → 其他语言：按记录把已替换的文本/属性还原为原文并清空记录；离开期间应用产生的新文本保持原文。
- 框架重新写入英文原文时（如 Solid 响应式更新、弹窗复用、列表重排），插件检测到当前值已不同于译文后按新的英文原文重新翻译；若新文本不在语言包中则回退原文并清除旧记录。
- 主进程菜单翻译使用应用的 `oc_locale` Cookie 门控：仅 `zh`（简体中文）时翻译菜单模板；`en`、`zht` 或读取不到 Cookie 时不处理。仅修改菜单项的 `label`，保留 `role`、`click`、`accelerator`、`id`、`enabled`、`visible`、`checked` 和 `submenu` 原有逻辑；不修改调用方传入的原始模板对象。

## 5. 已知限制

1. **跨节点拆分文案**：若应用把一条英文文案按任意标记拆成多个文本节点且片段本身不在语言包中，DOM 层无法拼接匹配；目前已针对源码审计发现的已知拆分（Code Mode 工具加载标签）和拼接标签补充 `supplements`。后续版本如新增类似写法，可按同样方式追加条目。
2. **Canvas / 伪元素 / 浏览器原生弹窗**：Canvas 绘制文本、CSS `content` 伪元素、系统原生文件选择框与系统对话框不在 DOM 文本节点范围内，不会翻译；内置浏览器的跨域 iframe/网页内容与 MCP 应用内部页面属于用户/第三方内容，不处理。
3. **主进程菜单首帧时序**：主进程通过异步 Cookie 获取应用语言，插件启动后约 1.5 秒内刷新一次；极早期构建的菜单可能短暂保留英文，待下次菜单构建即恢复中文。主进程菜单中未收录语言包的标签保持原文。
4. **版本适配**：语言包覆盖 OpenCode Desktop 2.5.1 的缺失键与 `extension-manager` 1.3.1 缺失键。应用或扩展管理器升级后新增的键不会被猜测翻译，而是自动回退英文原文；可在 `locales/zh-Hans.json` 中按相同结构追加后执行构建脚本。
5. **第三方插件内容**：插件详情页中从远程仓库加载的 README 正文、用户自定义来源返回的插件简介、插件名称/包标识符等属于第三方内容，不保证逐句翻译；OpenDock 官方目录中的分类与简介已按 `catalogue` 精确映射翻译。产品名、命令名、协议名、版本号等保留原文。
