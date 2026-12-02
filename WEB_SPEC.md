# Prometheus Web · 云端 Agent 发布、浏览器阅读

**给 6.2sol 的实施规格** · 2026-12-02 · 分支 `Prometheus_web` · 基线 `18ccaa11fc1874d3df9a3b5eec7b0153b28652ea`

## 1. 先跑通这件事

我把一个学习视频交给 Dot 或 Hark。它整理出总结、字幕或思维导图，打开 GitHub 仓库，按 README 放入一个条目，检查、提交、推送，最后给我一个可以直接打开的阅读链接。我在手机上点开，能读正文、看图、沿时间戳回到原视频。生成机器即使关机，这条链接仍然有效。

| 用户已经确定的要求 | 落到产品上的结果 |
| --- | --- |
| 个人学习，主要自己看，内容可以公开 | 直接打开公开 URL。知识库、笔记、导图、字幕及配图可以进 GitHub。无登录、用户表、私密空间或访客提交功能。 |
| 平时交给 Dot、Hark 一类云端个人 Agent | 任何能读写仓库的 Agent 都可以投稿。它只需要文件规范和 Git 写入能力，不需要桌面端、SSH 权限、本站 API Key 或专有 SDK。 |
| Cloudflare 承载网站，自有 Linux 服务器用于生成 | 发布和阅读彼此独立。Agent 可以直接交稿；需要复用原视频处理能力时，在 Linux 上产出相同的文件。Cloudflare 只构建和分发网站。 |
| 前端风格已定，要求奖项级视觉完成度 | 以仓库的墨夜液态玻璃和浅纸精读为视觉基线；按第 7、8 节的八个维度对标、修正、复查。 |
| 禁止过度防御性编程 | 内容错误在构建时指出一次；浏览器只处理加载、确实缺少某种内容、文件读取失败等用户能遇到的状态。使用 Git、静态文件、现有组件解决主流程。 |
| 在新分支二开，完善 README 技术栈说明 | 此次交接只提交本规格。实施者在同一分支提交网站、必要的 Linux 适配、测试及 README，并在推送后核对远端提交。 |

**本规格的建议选型**：公开成品与代码同分支、一个条目一个目录、由构建生成总目录、Cloudflare Workers Static Assets 纯静态托管。这样 Dot 只改它正在整理的条目，网站也没有需要维护的运行时 API。本规格没有假定 Dot 或 Hark 的产品内置某个连接器，Agent 使用主人已授予的 Git 能力即可。

## 2. 原项目已经有什么

| 位置 | 现状与 Web 改动 |
| --- | --- |
| `app/src/shared/tokens.css`、`motion.css`、`GlassLens.tsx` | 已有 Direction C「液态玻璃（墨夜）」、暖金与暗绿环境光、宋体标题、空间与透明度两种运动曲线。玻璃用 Canvas 生成位移图再交给 SVG 滤镜，集中在侧栏和阅读工具条。以此继续设计。 |
| `app/src/App.tsx`、`shared/FirstRun.tsx`、`shared/useLibrary.ts` | 现有首屏先选本地数据目录；默认进控制台，队列每 1.5 秒轮询，知识库默认每 4 秒刷新。公开站入口直接进知识库，读取一次内容目录，按打开的视图取对应资源。 |
| `app/src/shared/api.ts`、`platform.ts`、`nav.ts` | 现有客户端请求 `127.0.0.1:<port>`，由 Tauri 提供 token，普通浏览器预览默认走 8765 / e2e。现有导航状态在 React 内。Web 入口使用同源静态路径和可复制的 URL；移出首次运行、队列和本机管理调用。 |
| `LibraryPage.tsx`、`features/report`、`mindmap`、`subtitle` | 三种视图已经共用条目选择器。精读用沙盒 iframe、目录与图片放大；导图使用 React Flow；双语字幕使用虚拟列表、时间戳及词典浮层。保留这些交互，给阅读组件传入公开内容，管理菜单留在作者侧。 |
| `backend/src/prometheus/library/index.py`、`publish.py`、`paths.py` | 现有 PDC 格式有 `index.json`、`llms.txt`、分类索引和每篇的 HTML、MD、SRT、TXT。交互树 `mindmap.json`、字幕 `segments.json` / `segments.raw.json` 和 `coverage.json` 却在 `.prometheus/cache/<id>/`。兼容旧库时要取到这些文件。 |
| `server.py`、`api/content.py`、`report/finalize.py` | FastAPI 目前运行于桌面 sidecar，报告返回时还会注入外链行为；已发布报告可以内嵌帧图。静态读者直接拿文件，须用真实报告复验外链、图表和目录，不能只改请求地址。 |
| 根 `pyproject.toml`、`runtime.py`、`agents/`、`report/workspace.py` | uv 锁的目标是 win32；运行时找 `.exe`，报告工具名/提示词含 PowerShell，部分启动器依赖 Win32 作业对象。Linux 生成需要实际移植与测试。现有 CI 只在 Windows 跑。 |

四张上游实图是桌面视觉对照。控制台可借鉴它的导航、间距与文字层级；Web 首页应打开可读的内容。[控制台](.github/assets/console.png) · [精读](.github/assets/report.png) · [导图](.github/assets/mindmap.png) · [字幕](.github/assets/subtitles.png)

## 3. 从云端 Agent 的一笔提交出发

**公开内容的唯一编辑位置是 `content/<id>/`。** Linux 导出器和云端 Agent 写同一格式，手写笔记也能用。网站每次构建从目录生成阅读索引，GitHub 与 Cloudflare 的正常构建集成负责上线。浏览器在 `workers.dev` 或自定义域名上同源取文件，不依赖 GitHub Raw 的响应类型、缓存或 API 配额。

### 最小的一篇笔记

以下是拟实现的契约示例。主人给了视频和总结，Agent 只需提交两个文件。

```text
content/
  three-pockets/
    entry.json
    summary.md
```

```json
{
  "title": "三个口袋里的钱如何流动",
  "date": "2026-12-02",
  "category": "经济学",
  "source": "https://www.bilibili.com/video/BV1xJYT6EEYc/",
  "tags": ["财政", "分配"]
}
```

| 字段或文件 | 含义和规则 |
| --- | --- |
| 目录名 `<id>` | 永久链接标识。新条目用简短 ASCII 小写字母、数字和连字符，旧库直接沿用其十六进制 item ID。改标题、分类、补字幕沿用原目录。两个 Agent 写不同目录，互相无需改总表。 |
| `entry.json` | 必填 `title`、`date`（YYYY-MM-DD）；可选 `category`、`tags`、`description`、`source`（原始 HTTPS 链接）、`uploader`、`duration_s`。分类未给归入「未分类」。非视频笔记也可只有正文；只有来源支持时间跳转时才显示相应操作。 |
| `summary.md`、`report.html` | 至少有一种可读成果即可发布。Markdown 是 Agent 首选，支持中文标题、段落、列表、表格、代码和相对配图。旧精读可直接交自包含 HTML。两者共存时默认阅读 HTML，同时提供 Markdown 下载。不要求 Agent 手搓 HTML 模板。 |
| `mindmap.json`、`mindmap.md` | 复用现有 `{title, root}` 树及 `TreeNode` 字段，如 `type`、`label`、`children`、可选 `summary`、`time`（秒），保留现有丰富叶节点。只有 MD 时可阅读大纲并下载；有 JSON 才出现可交互画布。构建不替 Agent 猜节点或虚构时间。 |
| `segments.json`、`segments.raw.json`、`subtitles.srt`、`subtitles.txt` | 结构化段落沿用 `[{start,end,text,zh?}]`，时间单位为秒；`raw` 是可选原始识别。仅有 SRT 时在构建阶段读出时间段；仅有 TXT 时直接排成文本。导出优先使用已有对应文件，只有结构化数据时按现有 SRT/TXT 格式生成。原始版本与翻译开关只在确有内容时出现。 |
| `coverage.json`、`assets/` | 可选覆盖统计沿用原格式（要点时间单位为毫秒）；相对图片放在本篇 `assets/`。原报告内联的 SVG、JPEG 继续显示。有时间点、配图、术语时才显示对应交互。 |

**Agent 交稿顺序。** 读取 README 的文件示例 → 在现有索引中按来源查重（B 站分 P 须区分）→ 新建或更新一个目录 → 只提交这篇内容到 `Prometheus_web` → 查看部署结果 → 返回稳定链接和提交号。能执行命令的 Agent 先跑 `npm --prefix app run check:content` 和 Web 构建；只有 GitHub 文件写入工具的云端 Agent 也能交稿，Cloudflare 构建自动执行同一检查，失败信息指到具体文件。后一条路径不用在 Agent 环境安装 Node，也无需登录生成服务器。只有部署成功且链接出现此次修改，才报告「已发布」。遇到非快进先同步，同一篇有文本冲突则保留双方改动供核对，禁止强推。

**给 Dot / Hark 的一次实际委托示例：**

> 把这段视频整理进我的 Prometheus 学习库。先读 README 的投稿约定，用视频来源找到已有条目再补充。把你的总结写进 Markdown，已有的字幕、导图和配图一起提交；保留来源和真实时间码。推送后给我这篇的阅读链接、这次补了哪些内容，以及上线状态。

**Agent 也应能读回成品。** 从 README 找生产域名，从站点 `/llms.txt` 到 `/content/index.json`，再按索引的相对 URL 直读本篇可用的 Markdown、字幕或树 JSON。索引至少给出稳定 ID、标题、日期、分类、来源、首选阅读链接、各视图的资源映射；每个路径要能用普通 HTTP GET 读取。人类阅读链接与机器文件链接同时保留。只有 HTML 的旧精读可用已有 `report_to_markdown` 在旧库导出阶段提供文本副本；只有 Markdown 的新稿在 Web 构建阶段排版。在仓库内能直接读笔记，即使没有浏览器和网站写权限也能检索与复用。

**内容校验只做出版所需的几项。** 校验必填字段、ID、实际引用的文件、可解析的树和字幕时间、至少一种可读成果；输出具体文件与出错字段。输入错误让本次构建失败，上一版网站仍可读。用目录枚举生成索引，默认按日期降序、同日按 ID 排序。正常缺少导图或字幕的笔记仍能发布。课程视频、下载缓存、模型、日志、SQLite 和模型密钥都不属于一篇笔记；只发布条目契约列出的成品。内容公开，主人仍可选择把哪些笔记放进仓库。

## 4. 两端的技术栈与改动位置

| 层 | 现有技术 | 交付给 Web 的改动 | 验证方式 |
| --- | --- | --- | --- |
| 浏览器 | React 19.3、TypeScript 7、Vite 8.3、原生 CSS、Noto Serif SC；精确版本见 `app/package-lock.json` | 继续用 `app/` 和 npm 锁文件；独立 Web 入口组装知识库和三种阅读视图。复用展示组件与主题，桌面入口继续拥有任务、设置和首次启动。避免复制三套阅读器。 | 纯静态构建在普通浏览器打开；生产 Web 模块图不加载 Tauri 插件、桌面设置、模型目录或测试后端。 |
| 导图与字幕 | `@xyflow/react` 12、`@tanstack/react-virtual` 3 | 打开导图才加载画布包；字幕保留按实际高度测量的虚拟滚动，切换译文或屏宽后重新测量。 | 首页网络记录无导图代码及各篇正文；长字幕可跳到末段，缩放和译文切换后不重叠。 |
| 内容构建 | 当前读取本地 HTTP API | 在 `app/scripts/` 放一个内容构建入口。扫描仓库根 `content/`，输出稳定目录、条目资源路径及可用视图；同一入口提供检查模式。仅 Markdown 解析需新增依赖时，选一个支持表格、可关闭原始 HTML 的构建期解析器，固定版本。 | 脱离 Python、GitHub token 和模型 Key 也能构建；同一内容两次构建生成相同索引。 |
| Web 托管 | 当前是 Tauri 2 / Rust / WebView2 安装包 | 新增 Wrangler 为开发依赖，通过 Workers Builds 连接 GitHub。配置只声明静态资源目录，不写 Worker 业务代码。沿用全站同源的文件读取。 | Cloudflare 预览环境能直接打开条目链接；停止 Linux 处理服务后仍能完整阅读。 |
| Linux 生成 | Python 3.12 / uv、yt-dlp、ffmpeg、云端或本地 ASR、Pi / VRA、SQLite 和 PDC 成品目录 | 复用原流水线和成品导出，在 Linux 命令行运行。Agent 已经做好内容时直接跳过这一层。模型费用只发生在作者主动生成时。 | Linux 实机或 CI 上按 README 从视频或测试材料得到可发布目录；网页部署不安装 Python、ffmpeg、Rust 或模型。 |
| 发布数据 | 桌面本地可读文件与内部缓存 | Git 保存公开内容快照。构建输出的 `/content/index.json`、`/llms.txt` 与条目下载链接从同一内容目录派生。索引只含列表元数据、能力和资源 URL，正文按需加载。 | 新增、改名、更新、撤回一篇后重新构建即可反映变化；旧链接按稳定 ID 工作。 |

**部署约定。** 建议 `app/wrangler.jsonc` 配置 `assets.directory = "./dist-web"`，固定开发时实际验证的 `compatibility_date`。Workers Builds 的根目录填 `app`，生产分支为 `Prometheus_web`，构建命令为 `npm run build:web`，发布命令为 `npx wrangler deploy`；npm 依赖通过该目录的锁文件安装，本地从干净检出先跑 `npm --prefix app ci`。构建对 `../content` 使用仓库相对路径；构建触发范围必须含根 `content/**` 和 `app/**`，用一次仅改正文的提交验证触发。Web 输出目录与桌面的 `app/dist` 分开，加入忽略规则。主站入口用 hash 路由，资源保留真实 404。回滚按发布提交做 Git revert 并重新构建。配置和构建设置的职责见 [静态资源](https://developers.cloudflare.com/workers/static-assets/) 与 [Workers Builds 配置](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)。

成品随 Git 发布最适合目前的个人库。部署前检查最大单文件和站点资源数，带大幅内联图的长报告尤其值得检查。若实际触及 Cloudflare 限制，先将大图拆为本篇资源、优化图片并复测。只有出现无法通过整理解决的规模问题时，再决定对象存储。首版无需 R2、D1、队列、Tunnel、GitHub 写入 API 或网站发布端点。[Cloudflare 静态资源用量与限制](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)

### Linux 作者路径

1. 以常见的 x86_64 Linux、Python 3.12、系统 ffmpeg/ffprobe、Node 和 Pi 为首个验证组合。此处是建议的测试基线，实际发行版和硬件在执行记录注明。在根 `pyproject.toml` 和 `uv.lock` 支持 Linux 解析，保留已有 Windows 测试。仅在 Linux 安装实际失败的重依赖上拆可选组，按需要安装本地 ASR。
2. 修改 `backend/src/prometheus/runtime.py` 的二进制查找，区分 Linux PATH 与 Windows 安装包。检查 `report/pi_run.py`、`report/workspace.py`、`agents/contain.py`、`agents/runs.py` 中的 PowerShell 工具名、命令提示和 Win32 启动器。仓库内 `vendor/video-report-agent/src/video_report_agent/pi.py` 已有 Bash 工具配置可复用。生成进程以普通 Linux 用户在指定工作目录运行；取消、退出及重试沿用现有任务语义。
3. 给作者一个可从 SSH 执行的命令，接收视频 URL、数据目录、目标产物、精读深度和配图开关；复用 `tasks/` 和现有配置。把成品导出做成独立命令，可重复作用于已有知识库而不重新下载、转写或调用模型。建议接口为 `prometheus generate <url> --data-dir <dir>` 与 `prometheus export-web --data-dir <dir> --out <repo>/content`。这些是目标命令，实施时要注册入口并实际跑通。配置模型的按键/订阅只存在于生成主机；README 给出可用的最小模型配置和所选 ASR 所需依赖。
4. 第一条 Linux 真机路径用 Pi 加一种可用转写来源走通「链接 → 总结、字幕、导图 → 可读文件」。无模型凭据的 CI 用已有 fake pipeline；记录真实验证所用的模型、是否使用原字幕、哪些产物成功。Codex CLI、Claude Code、本地 GPU ASR 等在 Linux 上逐项按实测标为“已验证”或“桌面已有、Linux 待验证”。公开发布直接用 Dot/Hark 成品，完全允许不配置这些工具。
5. 旧库迁移从现成的 PDC 索引读取稳定 ID、分类、来源和有值的文件，必要时定向读该 ID 的结构化缓存。只有 MD 或 SRT 的旧条目也可以按第 3 节阅读。导入不修改原库。更新既有条目时只同步该条目选定的产物；批量导出不清空 `content/`，不覆盖与当前导入无关的 Agent 笔记。以真实 Linux 路径和含空格、中文的输入测试。

## 5. 阅读体验

| 界面 | 桌面操作 | 手机操作及关键状态 |
| --- | --- | --- |
| 知识库首页 `/#/library`（裸域名也进此页） | 保留「火」印和玻璃侧栏。第一屏是知识库标题、分类或搜索、按日期排列的笔记。标题是主链接，来源、日期、摘要从属；卡片只标实际有的产物。用现有分类、条目和图标结构，不另做宣传首页。 | 先见标题与第一篇，分类收入可关闭的选择器。长标题允许两行，搜索覆盖标题、标签、摘要。空库显示一句「还没有发布笔记」；搜索无结果给清除筛选动作。 |
| 精读 `/#/items/<id>/report` | 墨夜框架内放浅纸。沿用章节导航、缩放、图注、图片放大及上下图；完整度数据存在才显示覆盖数。区分条目简介与正文，避免列表摘要和正文导语连续重复出现。 | 顶部留下返回与视图切换，目录和缩放进可触达菜单；正文、表格、公式、图例在手机上逐项复核。只有宽表或代码块可局部横向滚动。 |
| 导图 `/#/items/<id>/mindmap` | 延用金赭根、暖金主题和暗绿话题。首次看到根与主要分支；将「适应画布」留给全图总览。选节点后可读完整文字、定位精读、跳转来源时间。 | 选中节点后在下方展开详情，保留可拖拽画布空间；缩放靠手势和可点击按钮都能完成。仅有大纲 MD 时展示同层级的文字大纲。 |
| 字幕 `/#/items/<id>/subtitles` | 保留等宽时间码、原文与次级译文、SRT/TXT 下载。B 站多 P 的链接需保留 `p`；YouTube 的时间点用秒。 | 缩短时间码列，译文跟随本行原文；桌面悬停查词在手机上支持点按。首版直接复用现有在线词典链接；随条目确有本地词条时再展示释义，不请求桌面词库安装。 |

三个视图共用条目 ID、来源和同一条导航历史。只完成字幕或总结也能从首页一次打开对应视图。同篇切换、后退、前进、刷新和复制链接都回到预期位置。`?t=165` 放在 hash 内可表达「在精读中查看 2:45」，复用现有章节定位。未知 ID 告知「此笔记不存在」并给出回库入口；存在的条目若缺指定视图，列出该篇实际可读内容。资源缺失或网络出错时说明哪份内容打不开，提供重试；不能显示为“尚未生成”掩盖加载错误。

**报告兼容。** 静态读取 HTML 后复用 `themeReport` 与 `ReportView` 现有沙盒，供嵌入的数据可构建为文本资源再写入 `srcDoc`。相对图使用该条目资源基址；保留已有内联图。确认静态 HTML 不依赖 `api/content.py` 的动态注入，正文来源链接用真实可点击的浏览器链接，目录、覆盖跳转和图片查看器均需测试。Markdown 生成的纸张使用相同标题、图注和章节结构。测含中文文件名、空格、长英文、表格和 SVG 的实际内容。

## 6. 视觉方向与参考作品

**想保留的第一眼**：桌面左侧是一块带暖绿反光的墨色玻璃，右边是一页能静下心读的纸。打开导图时，纸面退下，金赭色根节点成为起点。每个视图只有一个视觉中心。奖项级要求落在文字、材质、节奏和交互的完成度上，所选参考的作用如下。

| 参考 | 本项目采用的判断 | 在哪个画面验证 |
| --- | --- | --- |
| Topinspo Design Vocabulary | 用 proximity、baseline alignment、tabular numbers 检查条目标题、摘要和时间码；用 origin-aware motion 和 press state 检查按钮、目录浮层。 | 首页同时放长短标题，字幕放中英混排，打开目录慢放进出场。[设计词汇](https://topinspo.design/vocabulary?feel=new) |
| Awwwards Animation 与 SOTD 案例 Humana | 学习单个交互如何服务当下操作。列表进入正文时让读者明白“刚打开了哪篇”；关闭图片回到原来的图与阅读位置。 | 对照 Awwwards 动效作品及 Humana 的微交互案例，观察状态交接、起止时刻、连续操作是否被动画耽误。[动画作品](https://www.awwwards.com/websites/animation/) · [Humana 案例，第 29 页](https://assets.awwwards.com/awards/gallery/2023/07/HOT-RIGHT-NOW-BOOK-2023.pdf#page=29) |
| ThreeUI · Studio Glass | 官方示例用不同光照和可移动折射控件表现厚度。本项目取其边缘高光、暗部和折射之间的关系，使用已有 Lens，在不同背景上保证文字清楚。 | 比较侧栏顶部、暗部、选中项和顶部工具条的轮廓。按下态只动控件，滚动正文时背景光保持安静。[用户参考](https://threeui.com/studio-glass) · [官方组件说明](https://threeui.com/three-js/studio-glass) |
| Webby · Pentagram Archive（Best User Experience） | 用档案型获奖作品对照“找到一篇、读完、回到原集合”的路径。 | 记录从分类进入条目，再后退时筛选和滚动位置是否正确。[Webby 获奖记录](https://winners.webbyawards.com/2026/websites-and-mobile-sites/features-design/best-user-experience/363516/pentagram-archive) |
| FWA · Interaction Library | 作者的交互样例支持点击打开、Esc 放回。借这个具体动作检查节点详情和图片的进入、退出及焦点归还。 | 截下打开前、打开后、关闭后三帧，以触屏重复同一动作。[作品](https://library.jjangik.kr/) · [FWA 收录](https://thefwa.net/label/vote/day/2026-09-19) |

## 7. 八项 CHECK，对应具体修订与证据

下列数值是实施起点和可检验的下限，最终仍需以内容实图复核。颜色和字体继续集中在 `tokens.css`，时长和曲线继续集中在 `motion.css`；保持 `lint:design` 有效。

改动位置可直接从这些文件着手：全局栅格、玻璃导航和阅读工具条在 `app/src/shared/base.css`、`Sidebar.tsx`、`ReaderTools.tsx`；纸面内容样式实际位于 `app/src/features/report/theme.ts` 注入的 iframe 中，外层 `report.css` 单独改动不会让文章字号生效；导图节点/视口看 `features/mindmap/layout.ts`、`MindmapView.tsx`、`mindmap.css`；字幕换行、触屏查词和浮层尺寸看 `features/subtitle/SubtitleView.tsx`、`Lookup.tsx` 和 `subtitle.css`。

| CHECK | 现有画面的机会与实施动作 | 通过条件 |
| --- | --- | --- |
| Typography · 排版 | 保留 Noto Serif SC 600 用于标题，系统无衬线用于界面，时间码用等宽数字。网页正文从 16–18px、1.65–1.8 行高起调；宽屏文章主段落首选每行约 35–45 个汉字，宽图可越出文字栏。修正精读截图首段横跨整页的行长。 | 中英混排、长标题、引号、编号和 3 位数小时的时间码不挤压正文。字体加载时标题换行可控；浏览器 200% 缩放仍能读完并返回。 |
| Whitespace · 留白 | 当前主栏桌面设有固定页边距，分类栏另占 232px。建议 4/8/12/16/24/32/48px 间距级差，小屏页边 16–20px，大屏 32–48px；来源贴近标题，组与组拉开。阅读页把空间留给段落、图注和节标题。 | 首页、长文、字幕各做一次灰阶截图。仅看间距就能分辨哪段译文、哪条来源、哪个图注属于谁；短条目也保持稳定节奏。 |
| Visual hierarchy · 层级 | 原控制台以“开始”为动作中心，Web 首页改为笔记标题。精读以文章标题和章节为轴，导图以当前选中节点为轴。次要动作收入原有工具条。 | 首屏能说出“我在哪、读哪篇、怎么返回”。同屏仅一个主动作获得最强强调，来源、标签、导出皆不抢正文。 |
| Color · 色彩 | 沿用窗口 `#1b1e22`、缟色 `#efe7d6`、金赭 `#c79a62`、纸面 `#f5efe2`。现有 `--report-muted #7d8b94` 与纸面计算约 3.06∶1，需专门调深小字号来源、时间和图注；正文色 `#3a4750` 与纸面约 8.34∶1，可作基准。 | 小字至少 4.5∶1，大字至少 3∶1；玻璃叠色在最亮、最暗位置各测一次。选中态同时有形状或文字线索。[W3C 对比度说明](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) |
| Motion · 动效 | 沿用现有 120ms 悬停、325ms 效果、508ms 空间曲线作为基线。精读/导图/字幕共享切换指示；图片从触发图进入与返回。大块正文切换只做短过渡，按键和滚动立即响应。 | 录制一次“打开文章 → 导图跳章 → 放大图片 → 关闭”。普通模式动作方向明确，快速切换没有残留层。开启减少动态效果时去除移动和顺滑滚动，同时检查 iframe 内部与 React Flow。 |
| Micro-interaction · 微交互 | 链接、选项、节点和下载动作分别设计 hover、focus-visible、pressed、selected。图标保留可读名称；弹层对准触发位置，有 Esc 和点按关闭。复制链接给出一次就地确认。 | 键盘可走完三视图、目录及返回；关闭叠层后焦点归位。触屏不依赖悬停，主要点击区建议至少 44×44 CSS px。 |
| Responsive · 响应式 | 从现有 224/92px 侧栏、232px 分类栏、380px 导图详情和 320px 词卡出发。宽屏保留玻璃侧栏；平板保留单侧导航，分类可收起；手机改紧凑顶栏、分类抽屉和节点底部详情。 | 在 360/390/768/1024/1440px 宽度以及手机横屏检查。页面没有意外横向滚动，安全区、浮层和键盘不挡住返回；导图双指缩放与浏览器页面滚动各有可操作区域。 |
| Originality · 原创性 | 将「火」字印、暖光玻璃、浅纸精读和带时间的知识节点作为作品识别点。列表卡、时间码在三视图复用同一笔触。每处视觉强化都指向一篇笔记、一个时间或一个操作。 | 把首页、精读、导图、字幕并排，隐藏产品名后仍能看出同一产品。删去不帮助阅读的宣传标语、装饰数字、泛光卡片和全屏入场。 |

## 8. 实施顺序与验收

| 里程碑 | 可运行交付 | 完成证据 |
| --- | --- | --- |
| 1 · Agent 的第一篇笔记 | 实现第 3 节格式、构建期校验和静态索引。用仓库已有 fixtures 做测试材料，示例与主人的真实笔记可区分。 | 从全新检出仅加 `entry.json` 和 `summary.md`，不启动 Python、不设 Key，构建后可读；重复构建无索引差异。无效资源路径在发布前精确报错。 |
| 2 · Web 阅读闭环 | 独立 Web 入口、首页、深链接和三视图，按第 5 节接入旧 HTML、结构化导图和双语字幕。 | 停掉本机 API，Playwright 访问实际静态构建。检查首次打开、刷新、前进后退、下载、图像放大、导图跳章、字幕回到 B 站分 P/YouTube 时间。浏览器网络中没有 127.0.0.1 后端或 `/api/` 请求。 |
| 3 · Linux 作者路径 | 在 Linux 完成生成、旧库导出、增量提交。和纯 Git 投稿使用同一内容检查。 | 一份完整产物、一份仅字幕、一篇仅 Markdown；重复导出后 ID 和链接不变。Linux 产物随 Git 发布，关停生成机仍能在线读。 |
| 4 · 视觉修订 | 八项视检、触屏与键盘复核、按视图分包。保留宽屏品牌识别和移动端阅读全文能力。 | 以同一份长标题、双语、带图材料，保存桌面和手机的首页/精读/导图/字幕截图，另附交互录屏或逐帧记录。验证现有 token lint、减弱动效和页面缩放。 |
| 5 · Cloudflare、README、推送 | 生产分支绑定、Git 内容更新驱动发布、回滚演练与仓库交付说明。 | 从无后端的构建环境部署预览；一次只更新正文、一次补导图，两次都能打开同一链接。记录分支、Git SHA、通过的测试和实际预览地址。若无账号绑定权限，区分已验证的 Wrangler 本地构建和待绑定的线上步骤。 |

**视觉自审循环（READ → COMPARE → PATCH → 复查）。** 先用第 2 节原截图和第 6 节作品作对照；在相同内容、缩放与视口下逐个比较第 7 节八项。对每处可见差距记录「页面与视口 / 具体症状 / 对标作品与维度 / 修改 / 复查截图或录屏」。改完重跑受影响的操作，再通看全部八项。最后一轮在列出的设备、状态和样本内没有尚能指出的可见改进项，才记为 Ω。性能分或设计 lint 只能作为辅助证据，不能代替人的并排审阅。

**测试入口。** 复用 `npm --prefix app run test`、`npm --prefix app run lint:design`、原桌面 Playwright 套件和 `uv run pytest backend/tests -q -m "not live"`。Web 增加独立的静态构建/E2E 命令，避免复用会启动 fake API 的配置作为 Web 验收。新增用例只覆盖本次迁移的断点：纯 Git 投稿、无后端阅读、旧内容兼容、窄屏、仅改内容触发发布及 Linux 运行。首页分析网络请求与 JS 构成；移动端冷启动记录加载耗时和布局跳动，目标 LCP ≤2.5s、CLS ≤0.1，记录设备和网络条件；报告大图、导图库和字库不要提前阻塞书架。

## 9. README 是给下一次的 Dot 读的

1. **开头给出线上阅读链接和“发一篇笔记”入口。** 第一屏放个人公开学习库的用途和真实 Web 截图。桌面安装包说明移到桌面章节，保留已有致谢、许可证与生成工具说明。
2. **写一份 Agent 可照做的发布示例。** 展示最小两文件、完整版可选目录、同篇补字幕的 diff、安装与校验命令、目标分支、推送成功与部署成功的区别、如何得到稳定链接。Agent 只有 Git 权限时，也能完成全部日常操作。
3. **技术栈用表说明版本、用途、运行位置和必选性。** 分列浏览器、内容构建、GitHub、Cloudflare、Linux 生成、原 Windows 桌面，各列以实装 lockfile 和验证环境为准。解释哪些操作会用模型，哪些只需要 Git。说明发一篇、补一篇和撤回一篇时分别修改哪些文件。
4. **从零部署和生成分两条路径。** 给出 Node 安装、静态构建、本地预览和 Cloudflare 的根目录/命令/生产分支/可选自定义域名，再单列 Linux 上的 Python、uv、ffmpeg、Agent、ASR 配置和验证命令。给出发布成品与内部缓存的文件对照，说明没有 `segments.raw.json` 时读者看到什么。
5. **所有命令按用户视角走一次。** 使用干净检出，用文档的命令发布一份代表性的测试条目；自有 Linux 服务器的私人路径、访问令牌和测试夹具不要出现在真实站点内容中。补上可重现的验证结果和已知平台限制。

**交给 6.2sol 的第一步**：切到 `Prometheus_web`，按第 3 节先做“一份 Markdown 从 Git 到浏览器”的最小闭环，再给同一篇补字幕与导图。读者侧完成的判断，是拿到 URL 就能读；作者侧完成的判断，是 Dot 拿到仓库说明就能发。最终连同八项视觉复审记录和新版 README 一起交付。
