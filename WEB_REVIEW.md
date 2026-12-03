# Prometheus Web 视觉与发布复审

2026-12-03 · `Prometheus_web` · [实施规格](WEB_SPEC.md)

复审使用《三个口袋里的钱如何流动》的同一篇文章、两张 SVG、三组导图分支和双语字幕。旧报告、长标题、SRT/TXT 和 1,000 段字幕由本地验收服务器单独加载。对照原 Windows 的[控制台](.github/assets/console.png)、[精读](.github/assets/report.png)、[导图](.github/assets/mindmap.png)和[字幕](.github/assets/subtitles.png)后，在 Edge 158 的触屏和桌面视口检查四个页面。

## 八项 CHECK

| CHECK | 比较时发现的差距 | 修订与复查证据 |
| --- | --- | --- |
| Typography · 排版 | 桌面旧报告首段太宽。手机长标题曾占三行，章节时间压过节标题。对照 Topinspo 的基线对齐和等宽数字。 | 纸面正文 16–17px、1.75 行高，段落最多约 43 个汉字宽。Noto Serif SC 600 负责标题，手机标题两行，章节时间使用次级等宽字号。检查了 111 小时时间码与 200% 的等效重排视口。 [Topinspo](https://topinspo.design/vocabulary?feel=new) · [手机精读](.github/assets/web/phone-report.png) |
| Whitespace · 留白 | 竖屏搜索栏有一段空白，表格、图注和译文需要各自清楚成组。 | 搜索填满分类按钮外的空间。正文图注紧贴图片，双语同段，行间用间距和细线分隔。灰阶复查首页、精读与字幕。 [灰阶对照](.github/assets/web/grayscale.jpg) |
| Visual hierarchy · 层级 | 原控制台由「开始」占据视觉中心。小屏导图只有复制按钮时也会多占一行。 | 首页日期和产物降为辅助，标题为主链接。精读以文章标题为主，导图以根节点和选中节点为主。复制入口在窄屏用带名称的图标。从分类打开后，返回保留筛选和滚动位置。 [Pentagram Archive](https://winners.webbyawards.com/2026/websites-and-mobile-sites/features-design/best-user-experience/363516/pentagram-archive) · [首页实图](.github/assets/web/desktop-library.png) |
| Color · 色彩 | 旧浅纸上的次级文字约 3.06∶1。玻璃在暖光边缘和背光中段亮度不同。 | 纸上次级文字调到 5.09∶1，正文 8.34∶1，书架次级文字 5.21∶1。桌面玻璃截图采样的暖光与暗部，次级文字分别为 6.94∶1、9.63∶1。视图选择有边线，节点选择有轮廓。 [Studio Glass](https://threeui.com/three-js/studio-glass) · [W3C 对比度](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) |
| Motion · 动效 | 跨视图要看出打开的是哪篇，关闭大图要回到原图和原位置。 | 保留共享工具条和空间缓动。逐帧复查打开精读、从导图定到章节、打开图、关图。减少动态效果时取消图片过渡、顺滑跳章和导图视口动画。 [Awwwards Animation](https://www.awwwards.com/websites/animation/) · [交互逐帧](.github/assets/web/interaction.jpg) |
| Micro-interaction · 微交互 | 悬停查词在触屏上不可用。Chromium 的合成鼠标离开事件还可能提前关闭点按弹层。目录、图片和节点详情关闭后容易丢失焦点。 | 目录和图片可用键盘操作，Esc 归还焦点。悬停弹层可随指针离开关闭，点按弹层由关闭按钮、点外侧或滚动关闭。复制链接就地确认，主工具至少 44px 高。测试分别覆盖点击缩放、双指缩放、滚动和复制。 [Interaction Library](https://library.jjangik.kr/) · [手机查词](.github/assets/web/phone-lookup.png) |
| Responsive · 响应式 | 第一轮横屏的懒加载图没有尺寸，3:2 平板的导图详情遮住右侧分支。 | 首张章节插图在打开正文时加载。3:2 平板详情排在画布下方，窄高横屏手机排在画布右侧，画布缩小时保留当前节点。窄屏搜索和导航保留安全区。逐页检查以下九种视口及返回操作。 [平板横屏导图](.github/assets/web/tablet-mindmap.png) · [手机横屏](.github/assets/web/phone-landscape-mindmap.png) |
| Originality · 原创性 | 控制台样式直接搬进 Web 会削弱书架和阅读之间的区别。 | 同一枚「火」印和玻璃框架贯穿墨夜书架、浅纸与金赭知识节点。四视图并排检查，标题、时间码与选择态来自同一组设计令牌。 [桌面精读](.github/assets/web/desktop-report.png) · [桌面导图](.github/assets/web/desktop-mindmap.png) · [桌面字幕](.github/assets/web/desktop-subtitles.png) |

Humana 案例 PDF 的指定页未能直接打开。动效对照采用可访问的 Awwwards Animation 作品集，并用逐帧截图核对交互方向。纸面和玻璃对比度用令牌和带实际叠色的截图像素计算。

## 视口与可复现证据

| 设备 | 视口 | 实图 |
| --- | --- | --- |
| 手机竖屏 | 360×800、390×844 | [首页](.github/assets/web/phone-library.png) · [精读](.github/assets/web/phone-report.png) · [导图](.github/assets/web/phone-mindmap.png) · [字幕](.github/assets/web/phone-subtitles.png) |
| 手机横屏 | 844×390 | [精读](.github/assets/web/phone-landscape-report.png) · [导图](.github/assets/web/phone-landscape-mindmap.png) |
| 平板横屏 | 768×512、1024×683、1200×800 | [首页](.github/assets/web/tablet-library.png) · [精读](.github/assets/web/tablet-report.png) · [导图](.github/assets/web/tablet-mindmap.png) · [字幕](.github/assets/web/tablet-subtitles.png) |
| 平板竖屏 | 800×1200 | [首页](.github/assets/web/tablet-portrait-library.png) · [精读](.github/assets/web/tablet-portrait-report.png) · [导图](.github/assets/web/tablet-portrait-mindmap.png) · [字幕](.github/assets/web/tablet-portrait-subtitles.png) |
| 桌面 | 1440×900 | [首页](.github/assets/web/desktop-library.png) · [精读](.github/assets/web/desktop-report.png) · [导图](.github/assets/web/desktop-mindmap.png) · [字幕](.github/assets/web/desktop-subtitles.png) |
| 桌面 200% 等效重排 | CSS 视口 720×450、设备像素比 2 | [复现用例](app/web-e2e/visual.spec.ts) |

测试覆盖所有视口的横向溢出、导图详情和返回。物理设备、Safari 与浏览器原生 200% 缩放仍待实机复核。

在 Edge 158 的 390×844 触屏模拟中，从空缓存用 70 ms RTT、下行 4 Mbps、上行 1 Mbps 打开本地 Wrangler 站点。最近一轮观测到 LCP 约 0.60 秒，CLS 0。首页应用 JS 约 74.8 kB gzip，导图、字幕和精读各自分包。网络记录在首次打开首页时只取一份内容索引。视图代码和正文按打开顺序加载，字库按 Unicode 范围加载。 [性能复现用例](app/web-e2e/visual.spec.ts)

## 发布与生成

| 验证 | 证据 |
| --- | --- |
| 首篇 Git → Cloudflare | `9f0a915` 已推至目标分支，临时 Workers 版本 `689b07c4-e6ff-4703-b1d0-998a80c3cdb3`。390px 视口打开两文件投稿生成的正文和表格。正文、原 Markdown、索引均 200，缺失文件 404。 |
| 仅修改正文 | `99ac7bb` 只改 `summary.md`。从该提交的源码快照构建，临时 Workers 版本 `4c0dd941-2035-4759-bcb4-467732a93611`。原 URL 读到了新增的 30 元算例。 |
| 回滚演练 | 在独立检出对 `99ac7bb` 执行 `git revert --no-commit` 并重新构建。构建产物沿用原资源路径，移除了本次增加的算例。 |
| 导图与字幕 | 2026-12-03 的临时 Workers 版本 `7bbb101e-b6f6-48a7-a091-2c3f45af1b84`。核对同一条目的三视图、Unicode 文件名配图和全部索引资源，线上索引只有公开示例。 [阅读示例](https://prometheus-web.cake-muscle.workers.dev/#/items/three-pockets/report) |
| 内容校验与回归 | 10 项 `e2e:web` 通过，覆盖重复构建、精确的坏引用报错、旧报告、无正文视图、SRT/TXT、时间跳转和网络重试。 `npm run test` 65 项通过，桌面 Playwright 68 项通过，`lint:design` 通过。 |
| 作者命令 | Windows 使用锁文件安装，后端离线测试 811 项通过。文档命令在含中文和空格的路径生成与导出示例，导出的 13 个资源通过同一内容检查。Ubuntu 24.04 的无凭据生成、导出及 Node、Pi、ffmpeg 原生路径检查通过。 [Linux 作者 CI](https://github.com/HAMBURGER31522/Prometheus/actions/runs/47098814444/job/144226834165) |

永久域名、Workers Builds 的 GitHub 绑定及一次真实视频与 Pi 的 Linux 生成需要部署账号和可用的模型凭据。Workers 的临时账号有效期为 60 分钟。Windows 桌面继续使用原本的本机生成路径，Web 阅读直接消费静态文件。
