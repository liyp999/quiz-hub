# 夜自习 · 刷题电台

一个带电台氛围的中文学习 webapp：课外读物全文阅读器 + 多学段题库刷题 + 错题本 + 交流区 + 白噪音电台 + 运营后台。

线上版本：<https://4mhvf899p297a.doubao.link/app/app_17jbgsbvgt8>

## 功能

- **课外读物**：28 本可在线阅读的公版书目，按体裁分 6 类（蒙学与声韵、诗词选本、现代文学、古典小说、文言与史传、山川与工艺），阅读器支持分章加载、可收起目录、正文自适应高度；另有古籍全库书架（多书源同步）、漫画与小说分区。
- **题库**：9604 道题，覆盖学前到职场的 6 个学段、30 个科目，按学段/科目/难度筛选，支持错题本与练习进度；管理员可在后台上传文件或图片持续补充题目。
- **交流区**：发帖、回复、楼中楼、举报与后台处理。
- **电台**：27 首内置曲目，白噪音与器乐循环，曲目由后台统一维护。
- **账号**：手机号 + 密码 + 图片验证码的本地账号体系，后端 session（Bearer Token）；支持微信/QQ 零成本模拟授权。
- **运营后台**：用户管理、内容管理、举报、公告、题目反馈、题库补充、音乐、数据统计、备份运维、审计日志；高危操作需 sudo 二次验证。

## 技术栈

- **前端**：Vue 3.5 + TypeScript 5.9 + Vite 8（`web-vue/`）
- **状态与路由**：Pinia 3 + Vue Router 4
- **样式与图标**：Tailwind CSS v4、tw-animate-css、lucide-vue-next、自托管子集化字体
- **后端**：Python 3.8+ / FastAPI 0.115 / Uvicorn / Pydantic 2
- **数据**：SQLite（原生 `sqlite3`），接口统一 `/api`，Bearer Token 会话
- **部署**：Nginx + systemd；妙搭产物分层 `dist/output`（HTML + 同源资源 + routes.json）与 `dist/output_resource`（JS/CSS/字体走 CDN）
- **工程化**：`vue-tsc` 类型检查、Chrome CDP 冒烟脚本、Python 题库/音频/字体工具脚本

`src/` 是早期 React 19 版的完整回退源码（`npm run dev:react` / `npm run build:react`），**不再是默认前端**；[docs/技术规范.md](docs/技术规范.md) 描述的是该模板工程的初始约定，仅对回退源码有效。

## 本地运行

```bash
npm install                  # 根目录依赖
npm --prefix web-vue install # Vue 前端依赖

# 后端（Windows；Linux/macOS 把路径换成 server/.venv/bin/python）
server/.venv/Scripts/python.exe -m uvicorn server.app:app --port 27342

npm run dev                  # Vue 前端 27343，/api 代理到 27342
npm run typecheck:vue        # vue-tsc --noEmit
npm run build                # 产出 dist/output + dist/output_resource
```

> 资源路径统一走 `web-vue/src/lib/assets.ts` 的 `assetUrl()`，不要把 `/texts/...` 这类裸根路径写进代码——线上应用挂在 `/app/<appId>/` 下，裸路径必然 404。

## 目录结构

```
web-vue/
├── src/
│   ├── views/        # 业务页面与后台各分区
│   ├── components/   # 公共组件、布局、播放器、基础 UI
│   ├── stores/       # Pinia：auth / player / adminUi / toast
│   ├── router/       # Vue Router 路由表与守卫
│   ├── lib/          # API 封装、鉴权、验证码、离线写队列等
│   ├── data/         # 书单、题库、目录、曲目等静态数据
│   └── assets/       # 样式与自托管字体
├── vite.config.ts    # 端口、/api 代理、妙搭产物分层与 routes.json
└── package.json
server/               # FastAPI 后端：app / admin / content / oauth / guji / captcha …
└── data/             # quizhub.db、音频与题目配图
public/               # 静态资源：texts/、audio/、icons/
deploy/               # nginx.conf、systemd、部署说明、服务端依赖
scripts/              # 浏览器冒烟脚本、题库/音频/字体工具
```

## 题库与读物来源

全部内容来自公开或开放许可的数据：

| 数据 | 许可 | 用途 |
|---|---|---|
| [chinese-poetry](https://github.com/chinese-poetry/chinese-poetry) | MIT | 唐诗三百首、宋词三百首、诗经、楚辞、幽梦影及诗词题 |
| [TAL-SCQ5K](https://huggingface.co/datasets/math-eval/TAL-SCQ5K) | MIT | 数学选择题 |
| [ECDICT](https://github.com/skywind3000/ECDICT) | MIT | 英语词汇题 |
| [chinese-xinhua](https://github.com/pwxcoo/chinese-xinhua) | MIT | 成语 / 汉字题 |
| [AGIEval](https://github.com/microsoft/AGIEval) | MIT | 综合测评题 |
| [GAOKAO-Bench](https://github.com/OpenLMLab/GAOKAO-Bench) | Apache-2.0 | 高考真题改编 |
| 公版古籍（三国演义、水浒传、红楼梦、论语、史记等） | 公有领域 | 课外读物正文 |

题库管线：`scripts/bank/fetch_sources.sh` 下载原始数据 → 各 `import_*.py` 归一化 → `merge_bank.py` 校验、去重、排序并输出 `web-vue/src/data/questions-*.ts`。

## 说明

- 账号、帖子、错题、进度等已由 FastAPI + SQLite 后端持久化，不再是纯前端 localStorage；早期纯本地版本只保留在 `src/` 回退源码中。
- 教材不在站内放正文，书架底部只给官方平台电子课本入口。
- `main` 与 `workbuddy-run` 分支保持同步；打包发布包与部署流程见 [deploy/部署说明.md](deploy/部署说明.md)。
