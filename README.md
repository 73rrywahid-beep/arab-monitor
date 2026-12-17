# Arab Monitor V2.0 ｜ 阿拉伯世界媒体情报工作台

中文界面，支持阿拉伯语双向文本。公开的新闻库与简报可以直接阅读。使用模型、提取原文和从后台触发采集需要单独授权。公开 Git 仓库不适合存放非公开资料。

[第一次部署](部署教程.md) · [功能对照](功能.md) · [数据与测试](验收报告.md) · [安全边界](安全.md)

## 运行方式

Node 24、Python 3.12，以下命令适用于 macOS / Linux。依赖前端使用锁文件，Python 的测试环境额外需要 Chromium 与 Redis。没有任何密钥也可构建、筛选、对照和导出。

```sh
npm ci
npm run build
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
python monitor.py serve
```

另开终端执行 `npm run dev`，访问 http://localhost:5173 。Vite 将 /api 转给本机 5000 端口。修改数据库后重启 Vite。Vercel 中由 api/ai.py 处理同源 POST。保留 Python 采集与服务端，便于复用全文提取、新闻清洗、引用规则和统一模型计费逻辑。前端采用 React、TypeScript、Vite。整个运行路径不需要 Cloudflare。

- 勾选报道后打开对照。点标题查看原文标题、摘要、要点，单篇支持提取和粘贴全文。原始报道、模型摘要、历史研判都需对照原文核实。选中多篇可追问立场异同。
- 多语检索对库内原文、译文、要点和采集标签做子串匹配。跨语言关键词扩展在采集时进行。新闻日期按采集环境时区归档。
- 简报下拉框列出历史版本与每日选读。选读按重要性排序，每个媒体至多一条。模型专题按关键词、评级、时间与媒体上限选材。Word 导出 docx，PDF 在打印窗口选保存为 PDF。
- `python monitor.py check` 检查信源，`python monitor.py run` 采集，`python monitor.py topic "红海"` 执行主题采集。后两项会改写本地数据，请在独立分支运行。无可用模型时保留原文。原文降级条目的默认分类为区域观察、默认评级 3，不能视作 AI 判断。
- GitHub Actions 定时执行并提交数据，Vercel 通过 Git 集成重建静态库。将长期数据保存在 Git，Redis 只保存配额、限流和短期缓存。数据增长时留意 GitHub 文件大小与浏览器整库加载成本。

## 复测

激活虚拟环境，保持开发服务器运行，5000 端口需空闲。执行 `python -m playwright install chromium`、`npm test`、`python e2e.py`、`python e2e_auth.py`。测试用独立临时 Redis 进程。完整 Git 历史下先执行 `npm run build` 再运行 `python verify.py`。restore.py 仅用于从指定旧提交重建补充档案，部署不需要运行。工作流 verify.yml 会在 PR 中复测。

## 当前个人免费部署

[打开免费版](https://arab-monitor-v2.vercel.app)。独立 Vercel Hobby 项目，仅发布前端与公开数据。没有模型密钥、Redis 连接、服务端函数或自动触发采集的按钮。可使用设备端模型或手动转到 ChatGPT。刷新时只读取原公开仓库 main 的 data.js，按 JSON 解析，追加未收录的新闻 ID。已有记录、模型简报和信源配置采用部署时快照。读取失败时显示内置库。若旧站的 Actions 原已配置付费模型，其独立费用不受此部署影响。

免费构建与完整版共用源码。执行 node free-package.js，使用输出的独立目录作为 Vercel 项目根目录，框架选 Vite、构建命令 npm run build、输出目录 dist。构建从锁定提交下载原始档案并验证 SHA-256，上传目录不含 API。这个部署按文件发布，代码更新需要重新发布。线上测试可执行 TEST_URL=https://arab-monitor-v2.vercel.app TEST_FREE=1 python e2e.py。

## 免费版翻译与追问

打开报道详情，选择「用 Google 翻译原文网页」可在新标签页查看译文，原文网址将发送给 Google。网站可能阻止翻译或限制正文访问。这时可把有权使用的原文粘贴进正文框，浏览器支持 Translator API 时可直接翻译，首次使用可能下载语言包。

新闻、报道对照和简报均支持「复制材料并打开 ChatGPT」。按钮把用户提供的材料、问题及所选新闻出处写入剪贴板，在官网由用户自行登录、粘贴和发送。若弹窗被拦截，可点击下方官网链接。不会自动发送问题或读取 ChatGPT 回复。使用哪个账号、可用额度和模型均由官网决定。官方对[远程托管应用的套餐授权](https://developers.openai.com/siwc/token-sharing-open-source)要求另行申请，此部署没有集成 Plus OAuth。

可选的本地模型由 WebLLM 在设备上执行，不请求付费 API。需要 WebGPU、约 2 GB 可用显存及网络。模型为 Qwen2.5-1.5B-Instruct-q4f32_1-MLC，权重约 869 MB，另有运行时和词表。点击下载才会请求 GitHub、Hugging Face 等模型资源，清除缓存或切换浏览器可能需要重新下载。模型质量与翻译准确度有限，请核对原文。为适配上下文，站内追问只传前五条摘要片段、简报片段及最近两轮对话到本地模型。关闭详情会清空当前对话。若设备不支持，使用官网入口。

运行 python e2e_local.py 检查线上免费版的剪贴板、来源链接、简报与对照路径。测试会阻止访问 ChatGPT，不下载权重，不产生付费调用。实际生成效果需要在有 WebGPU 的设备上验收。
