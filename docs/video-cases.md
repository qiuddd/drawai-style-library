# 外部视频案例库

案例供编程助手检索和复用。独立模板保留原来的引擎和要改的输入。画布内制作可以引用案例导出的素材，也可以在现有镜头卡和整片风格流程里复用具体组件。

## 打开风格总览

在仓库根运行 `node tools/build-video-style-gallery.mjs`，双击工作区里的 `视频风格库总览.html`。也可传一个绝对输出路径。页面包含搜索、来源和内容分类、收藏、案例详情、样片播放和 DrawAI 调用复制。索引和本机已有的封面会嵌入 HTML，上游图像、样片和源文件按原链接打开。

总览的「本地资源」包含内置风格、附带源码的模板和本机样片。「上游源码」跳转固定提交中的作者工程。「参考案例」提供原作、提示词或动效资料。Overlay Studio 的动效预览由上游原组件绘制，截图嵌入 HTML 后可以离线看。Lemo-Opuscar 可在详情尝试播放作者的在线视频，原版链接也保留。

更新 Overlay Studio 封面时，先按对应版本的上游说明启动本机开发服务，再运行 `node tools/capture-overlay-gallery-covers.mjs <motion-playground目录> http://127.0.0.1:5199/`，最后重新生成总览。封面图片位于 `tools/video-style-gallery-assets/overlay/`。

现有索引由人工整理的 [catalog.json](../src/motion/cases/catalog.json) 和按固定提交导入的 [discovery.json](../src/motion/cases/discovery.json) 组成。总览也展示 DrawAI 内置风格与同工作区中的本地样片。Lemo-Opuscar 的风格说明和 Awesome Opus 的创作者提示词保留原链接。Overlay Studio 逐卡保留原始组件入口。可用范围按索引标注。

更新上游库时，在 `catalog.json` 里修改各来源的 commit，运行 `node tools/import-video-case-index.mjs`，然后构建插件和 HTML。可用 `DRAWAI_CASE_SOURCE_CACHE` 指定上游元数据缓存。切换固定提交时用新缓存目录，或者让脚本直接读取上游。

## 第一次调用

```json
{"action":"cases","query":"产品规格 扫描 HUD"}
```

把上面的参数给 `mg_style`。用返回的 slug 调用 `{"action":"case","slug":"lemo-hologram-hud"}`，可读到复用方法、参数、DrawAI 编写的提示词、上游链接和本地入口。若要读取无人机的内容槽，只需再传 `"files":["content_alt.json"]`。其他模型可直接读[案例索引](../src/motion/cases/catalog.json)。

| 案例 | 跑通的范围 |
|---|---|
| `explainer-continuous-world` | 用 Skia 原引擎在 Windows 渲完 6 秒、1080 × 1920、30 fps 的无声画面，字体使用 Windows 替代。 |
| `lemo-hologram-hud` | 用同一浏览器引擎分别渲染电动车和无人机规格镜头，验证两套模型、配色和规格随配置一起切换。验收覆盖画面片段。 |
| `overlay-subtitle-to-cards` | 可查原始 SRT、动效 JSON、卡片表和提示词入口。 |
| `awesome-lava-lamp`、`awesome-kinetic-text`、`awesome-pixel-voiceover` | 可查原作者和固定版本的提示词入口。 |

## 重渲连续空间解说

将案例详情里的 `localRoot` 整个复制到新项目。安装已验证的依赖 `npm install --no-save skia-canvas@4.0.1`，确保 FFmpeg 在 PATH 中。在 Windows，把 `engine/lib.mjs` 的 `F` 换成本机字体。测试使用 Microsoft YaHei、KaiTi、SimSun、Arial 和 Consolas。按帧渲染时用以下命令。

```powershell
node engine/render.mjs 0 180 continuous-world.mp4
```

复用时从 `film.mjs` 改场景对象和锚点。`engine/world.mjs` 管同一空间内的物件、镜头和接力。

## 预览全息 HUD

在案例详情里的 `localRoot` 运行 `py -m http.server 8765 --bind 127.0.0.1`。在 Chrome 打开 `http://127.0.0.1:8765/?nosub`，等 `window.READY` 后在开发者工具控制台运行 `window.render(11.45)` 可看第一项规格锁定帧。切换到 `?content=content_alt.json&nosub` 查看无人机。完整声画构建从案例详情的 `upstreamBuild` 进入。

复用时只换 `content.json` 和模型 JSON。使用模型真实存在的零件 ID 绑定参数，沿用浏览器入口和引擎。字体与版权声明随本地包提供。

## 收录新案例

1. 在索引新增稳定 slug，写明作者、仓库、固定提交、原始许可、用途、引擎和提示词入口。
2. 授权允许再分发时才收录源码。保留逐文件许可与素材来源。把适合复用的参数和可替换的输入写出来，配一条项目原创提示词。
3. 按实际可用范围更新状态。`reference` 表示可查阅上游案例，`upstream-source` 表示可到上游获取源码，`rendered` 表示本机完成重渲染，`content-swap` 表示已按同一套代码验证过内容替换。已验证的画幅、字体替换和范围记录在 `verification`。
4. 运行 `npm run build`，再用 `mg_style cases` 和 `mg_style case` 检查检索、许可链接、入口和允许读取的文件。
