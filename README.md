# 个人作品集 · 第一阶段

Vite + Vanilla JavaScript + CSS，纯静态网站。下载材料以 AES-256-GCM 加密后发布，访客在本机输入密码解密，不接云端验证服务，不需要注册额外云账号、数据库或后端。

## 本地运行

### 页面栅格

`src/grid.css` 统一管理所有页面的布局：桌面 12 列，761–1100px 平板 8 列，760px 及以下手机 4 列。内容最大宽度为 1440px，列间距依次为 24 / 20 / 16px；外侧留白由 `--page-gutter` 控制。首页、精选作品、其他创作、案例、简历和本地加密工具均使用同一套容器与对齐线。

桌面首页入口及创作卡片各占 4 列，精选作品按图像 8 列 / 介绍 4 列排列，案例按目录 3 列 / 内容 9 列排列，单一目录从顶部贯穿项目概览、封面和正文，滚动时保持可见。简历的分区标题、日期和内容沿固定列线对齐；手机端目录移至概览前方，内容按阅读顺序纵向展开。调整全站布局时优先修改 `src/grid.css` 中的公共变量与对应页面规则。

需要 Node.js 22.12+（已在 Node.js 24 下验证）。在项目目录执行：

```powershell
npm.cmd install
npm.cmd run dev
```

访问终端给出的本地地址。Windows 执行策略限制 `npm.ps1` 时使用 `npm.cmd` 即可，无需修改系统策略。

```powershell
npm.cmd run check
npm.cmd run build
npm.cmd run check:build
npm.cmd run test:downloads
npm.cmd run preview
```

## 第一阶段范围

- 网站首页：Welcome 标题、简短网站介绍，下方为 Selected Works、BEYOND THE SELECTED、CV 三个玻璃质感按钮。桌面横排、手机竖排。
- Selected Works（`works.html`）：作品舞台铺满页面，无外层圆角边框或四周留白。页面仅保留作品空间舞台、项目信息面板、索引及左右切换按钮；没有顶部导航、介绍标题、额外说明区或页脚。桌面舞台随视口扩展，移动端简化为平面布局。保留方向键和桌面滚轮切换；移动端使用按钮。
- 除首页外，所有页面（Selected Works、BEYOND THE SELECTED、CV 及项目详情）统一使用左侧隐藏导航，不显示顶部导航。鼠标进入屏幕最左侧 28px 区域时滑出玻璃面板，可返回首页或切换三个模块；移开后自动收起。支持 Tab 显示、Esc 收起与点击外部关闭。触屏设备显示小型菜单按钮，点击展开；导航覆盖在内容上方，不挤压页面或增加外框。项目详情归属于 Selected Works，导航对应高亮。首页保留原有三个玻璃入口。
- BEYOND THE SELECTED（`beyond.html`）：独立其他创作页，包含不规则编辑网格、八类筛选、原生 dialog 大图/介绍/视频展示，支持 Esc 关闭与焦点回归。
- 完整案例页面结构：`project.html?id=human-ai-ethics`，独立访问、分享和刷新。
- 顶部优先显示 Demo / 视频 / 文档 / 下载状态，正文包含背景、贡献、过程、成果、资源。
- 人本 AI 游戏已有真实演示视频：由用户提供的 373.7 MB GIF 转为约 10.5 MB 的 H.264 MP4，保留原分辨率 1136 × 640、全部 1893 帧和 3 分 9.3 秒时长，无音轨。详情页顶部“演示视频”跳到页面内播放器，支持原生暂停、进度拖动和全屏。使用轻量 WebP 游戏封面、`preload="none"` 且不自动播放，避免首次下载整个视频；大体积原 GIF 不纳入网站发布资源。
- PeopleOS 已选用用户提供的九张设计稿：09 游戏封面用于作品舞台主图、详情封面及视频封面；10 开场画面与 03 AI 助手用于空间叠层；04 / 05 用于角色设定；06 / 07 / 08 用于可折叠的分支结局（含剧透）；01 展板保留全文并可放大。02 招聘顾问独立插画与已有封面内容重复，暂不使用。图片统一为 WebP，AI 助手保留透明背景，展板无损保存且不裁切。详情图延迟加载，支持点击放大、原尺寸打开、Esc 关闭与焦点回归。
- PeopleOS 路演材料：原版 19 页 PDF 加密为 `.pfe` 文件后发布。顶部与底部资料入口均提供查看、下载；两种操作都需在浏览器本机解密。正文保留角色依据、两轮交互对比、核心流程与伦理反思；段末解密后可打开 PDF 相应页。原 PDF 保持不变。
- 响应式布局、减少动态偏好、键盘操作、图片延迟加载及真实缺失状态。
- CV（`cv.html`）：根据用户提供的简历文字构建原生网页，包含姓名、求职意向、邮箱、意向地点、实习时间、教育背景、实习经历、五项项目经历与专业技能。下载原版 PDF 需输入密码；网页不内嵌整份 PDF，也不展示籍贯和手机号。下载文件保留原始内容。
- 三个模块均可通过独立 URL 直接访问与刷新，页面导航也链接至对应独立页面。「有分寸的倾听者」已补充中期研究案例（`project.html?id=considerate-listener`）；多模态硬件交互游戏已接入详情、视频与在线体验，PUDDING 的详情待补充。

已录入真实简历文字与原版 PDF、人本 AI 游戏演示视频、九张设计稿及路演材料。“项目文件”按用户选择，输入网站密码后打开原百度网盘，并显示提取码；网盘地址和提取码打包为加密入口，未作为公开直链写在页面中。网盘里的源文件本身没有重新加密。其他项目素材仍待提供。

## 内容与素材

### People OS 展示更新

根据用户提供的《PeopleOS_个人网站项目展示资料》完善首个作品，主名为 People OS，副标题为「当 AI 替人做判断，谁为结果负责？」。案例以问题与场景、两轮对照、核心玩法、助手交互、个人参与、制作迭代、入职回访和下一步组织；说明 96% 是剧情设定，两轮是不同人物的体验对照，联网回信/闲聊与规则控制的主线分开描述。个人贡献沿用已有前端及流程范围，不新增独立完成美术、人物或访谈的声明。

新增四张 WebP 从现有约 3 分 9 秒的演示视频在 50 / 70 / 90 / 130 秒处截取，位于 `assets/projects/human-ai-ethics/screenshots/`，分别展示单一岗位推荐、桌面与助手、第二轮求职补充材料、作品材料与助手解读。封面及播放器海报采用桌面截帧，原封面美术仍保留。截图明确标注为已有录屏，不代表新分发包已完成运行验收。

新展示资料引用的是 11 页路演一致版提案；网站已有的受保护 PDF 是 19 页，作为「路演材料（已有版本）」保留，未替换或重标页数。顶部及底部通过 `resourceMode: "case-study"` 显示观看演示、设计过程和已有受保护资料；公开试玩尚未提供，不显示空试玩按钮。`caseStudy.cards` 支持问题与助手行为卡片，单张界面图使用全宽展示，并保留放大查看。

`public/data/projects.json` 管理项目、展示资源和受保护文件 ID，`public/data/resume.json` 管理 CV 网页文字，`public/data/explorations.json` 管理其他创作。`public/data/downloads.json` 管理加密文件目录。CV 展示组件在 `src/cv.js`，下载界面与加密逻辑在 `src/downloads.js`、`src/file-crypto.js`。改密及本地加密工具使用方式见 [DOWNLOADS.md](DOWNLOADS.md)。

每个项目已有独立目录：

```text
public/assets/projects/
  human-ai-ethics/
  multimodal-play/
  pudding/
  considerate-listener/
public/assets/explorations/
public/assets/profile/
```

本地资源路径相对于 `public/`，不带开头斜杠，例如：

```json
{
  "cover": "assets/projects/human-ai-ethics/cover.webp",
  "screenshots": ["assets/projects/human-ai-ethics/screenshots/screen-01.webp"],
  "processImages": ["assets/projects/human-ai-ethics/process/process-01.webp"],
  "resources": {
    "demo": "https://你的真实演示地址",
    "video": "assets/projects/human-ai-ethics/videos/demo.mp4",
    "document": null,
    "download": null
  },
  "protectedFiles": { "document": "peopleos-pitch", "download": "peopleos-source" }
}
```

无资源继续用 `null`，不要填 `#` 或示例地址。简历使用 `profile.cvFileId: "resume"`，`profile.cv` 保持 null。PDF 和 ZIP 原文件只保存在 `private/files/` 等本地目录，不能放入 public。使用 `admin.html` 本地加密工具，或 `npm.cmd run downloads:encrypt`，重新加密并发布，下载密码才会更新。更新简历时还需同步修改 `public/data/resume.json` 的网页文字。首页标题与介绍分别在 `profile.welcome` 和 `profile.siteIntroduction` 中修改。

图片建议 WebP/AVIF、主图宽约 1600px，单张尽量低于 400KB；后续图和探索图延迟加载，视频使用 metadata 预加载。本站不预载所有项目图片。字体使用本机字体回退，无外部字体服务请求。

## BEYOND THE SELECTED 三维作品

万圣节南瓜糖果盒 / 首饰盒已收录于「工业产品」。列表使用实时三维预览，接近可视区域时才加载本地组件和 GLB；悬浮或键盘聚焦时提起盖子，离开后合上，减少动态效果偏好下直接切换状态。点击作品后可旋转、缩放、重置视角，以及在受支持浏览器中全屏查看。筛选切换和关闭弹窗时卸载对应查看器，加载失败时保留原始预览图。

素材在 `public/assets/explorations/pumpkin/`，作品文字、参数、模型地址和预览动画名在 `public/data/explorations.json`。当前采用压缩包中「南瓜7 / 85mL_pumpkin」的 GLB，保留原有几何和顶点颜色，校正 Z 轴朝上、毫米单位，并补充光照法线及非金属表面参数以适配网页展示。`LidOpen` 动画只将可取下的盖子垂直提起 26 mm；`scripts/prepare-pumpkin-hover.mjs` 可为没有该动画的同一模型补入动画。85 mL 是原文件给出的理论几何容积，不是实物测量结果。

`scripts/prepare-pumpkin-color.mjs` 通过材质倍率修正源文件 sRGB 顶点色被当作线性色解释的问题，保留原始顶点数据。列表悬浮使用约 22 mm 的提盖幅度及无回弹的阻尼过渡，移入移出时保留速度连续性；`npm.cmd run test:model` 验证颜色、往返动作及不同刷新率下的时间一致性。

## GitHub Pages / 子路径

### 唇游深海 · 多模态硬件交互游戏

根据用户提供的《科艺融合_个人网站项目展示资料》完善案例，项目主名为「唇游深海」，副标题为「儿童口腔肌肉训练交互产品」，标注《智能硬件设计》团队课程背景。用户已明确本次作业没有参与建模，并补充本人负责的电控程序流程。详情页及网页简历以电控程序开发与硬件调试为个人贡献：单路 FSR、HX711 和 I²C 差压采集，t / s / j / d 命令，以及简洁 / JSON 定时输出。`firmware` 章节直接展示带判断分支及循环回路的 SVG flowchart，保留 15 个节点、20 条连线、采集顺序和输出间隔；通过 `caseStudy.diagram` 管理。`node scripts/generate-firmware-flowchart.mjs` 可重新生成图文件。窄屏可横向滚动，亦可单独打开原图放大查看。浏览器侧校准、识别、游戏界面和产品形态按系统或团队成果展示，不归为个人独立开发。

`caseStudy.systemFlow` 渲染为可访问的系统链路图，桌面横排、窄屏纵排。该项目的 `resourceMode: "experience"` 显示「观看演示 / 试玩游戏 / 阅读设计过程」三个可用入口；`statusNote` 在概览中展示原型进度。其他项目的资源呈现方式沿用原设置。

电控图的 `diagram.animation: "firmware"` 展示交互演示台：紧凑的可点击流程画布、就近节点说明、放大画布、固定命令面板、三路模拟输入和串口输出。t / s / j / d 命令排队并在判断节点接收一次；t 使用当前拉力模拟值设置零点，后续输出反映输入与零点的差值，j / d 切换并保留输出模式。可播放、暂停、单步、重置，以及关闭输出时间条件观察回路。`src/firmware-lab.js` 与同名 CSS 管理交互及布局，静态 SVG 保留为原图入口。演示默认暂停，不连接真实设备，不代表实际采样时序；离开可见区域或切到后台时停止计时，减少动态偏好关闭流动箭头。运行 `npm.cmd run test:flowchart` 验证分支、模式保持、时间判断、两版图的连线及去皮差值。浏览器已实测去皮、JSON 输出、无输出回路、节点选择、放大画布、播放暂停和手机无页面溢出。

精选作品第二项现已开放详情页 `project.html?id=multimodal-play`，CV 的对应项目也链接到此页。详情包含实体产品封面、42 秒演示视频、交互说明与在线游戏入口。视频由用户提供的 HEVC MP4 转为 H.264/AAC MP4，保留 1280 × 720 分辨率与音轨，点击后才加载。

作品页「在线体验」链接至用户提供的 [唇游深海网页展示](https://dolphin-breath-game.app.workbuddy.host/?sharecode=DH4ZW22B6X)，保留完整分享参数并在新窗口打开。

详情页与作品舞台使用的 `home-live.webp`、`chapter-live.webp` 均从该线上展示网页实际运行时截取，分别展示含海豚与功能按钮的主界面、珊瑚森林的三关选择页。截图保留原始界面状态，裁去画布外留白并转为 WebP；不再使用纯场景底图充当界面展示。

本地游戏独立地址仍为 `games/breath-game/index.html`，由用户提供的「breath-game接硬件版.zip」接入；仅发布 HTML、JS、CSS 与运行素材，固件、Flash 备份、工具及压缩包不进入发布目录。`portfolio.css` 和 `portfolio.js` 提供返回入口、体验说明和长按演示按钮，调用原有键盘输入通道并保留设备输入优先规则。网站导航与游戏分开展示，给游戏原有控件留出空间。

无设备时长按 1 进入游戏，1 / 2 / 3 分别模拟抿嘴、抗阻与吹气；也可长按页面演示按钮。建议横屏体验。USB 接入使用原项目的 Web Serial 连接与校准功能，需桌面 Chrome / Edge 及 HTTPS 或本机地址，连接后按「设备」面板提示校准。存档位于当前浏览器。硬件信号与串口生命周期模拟检查已通过，真实设备联调仍需连接训练器实测。

`npm.cmd run check:build` 同时检查独立游戏入口、HTML 引用资源及返回链接在仓库子路径下可访问。

`base: './'` 配合多 HTML 入口及相对 public 资源，支持域名根目录与 `/仓库名/` 子路径，无需 SPA fallback。运行构建后发布整个 `dist/`。独立模块链接为 `/仓库名/works.html`、`/仓库名/beyond.html`、`/仓库名/cv.html`；案例链接为 `/仓库名/project.html?id=human-ai-ethics`。

网站已部署至 https://shuyue338-jpg.github.io/portfolio/ ，源码仓库为 https://github.com/shuyue338-jpg/portfolio 。GitHub Pages 使用 GitHub Actions；后续推送至 `main` 会运行 `.github/workflows/pages.yml`，通过内容检查、下载测试、生产构建和子路径资源检查后自动发布整个 `dist/`。本地私有原件、环境变量和凭据不进入仓库。

## 后续

第一阶段视觉确认后，再录入其余案例和真实素材。真实资源补充和公开域名部署后的网络验证留在第三阶段。

## 本次验证

内容校验、Vite 生产构建，以及模拟仓库子路径下的 HTTP 冒烟检查均通过。检查覆盖首页、独立详情地址、构建后的 CSS/JS 和 JSON 内容资源。

唇游深海接入后，已在独立 Edge 测试标签页检查详情、视频加载、长按演示进入主界面、海域选择与返回作品入口，并确认演示按钮与原游戏工具栏分离。原项目的九关配置、存档隔离及硬件信号/模拟串口回归检查通过。移动端与实际 USB 设备校准、佩戴动作及九关完整游玩仍待实测；以上检查不代表全站浏览器验收。
