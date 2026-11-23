# 夜自习 · 刷题电台

一个带电台氛围的中文学习 webapp：课外读物全文阅读器 + 多学段题库刷题 + 错题本 + 交流区 + 白噪音电台。

线上版本：<https://4mhvf899p297a.doubao.link/app/app_17jbgsbvgt8>

## 功能

- **课外读物**：28 本可在线阅读的公版书目，按体裁分 6 类（蒙学与声韵、诗词选本、现代文学、古典小说、文言与史传、山川与工艺），阅读器支持分章加载、可收起目录、正文自适应高度。
- **题库**：9604 道题，覆盖学前到职场的 6 个学段、30 个科目，按学段/科目/难度筛选，支持错题本与练习进度。
- **交流区**：发帖、回复、楼中楼。
- **电台**：白噪音与器乐循环，配读书/刷题场景。
- **账号**：本地账号体系（图片验证码 + session）。

## 技术栈

- React 19 + TypeScript + Vite
- Tailwind CSS v4 + shadcn/ui + lucide-react
- react-router-dom、framer-motion

模板工程约定见 [docs/技术规范.md](docs/技术规范.md)。

## 本地运行

```bash
npm install
npm run dev        # 默认端口见 spark.json
npm run lint       # typecheck + eslint
npm run build
```

> 资源路径统一走 `src/lib/assets.ts` 的 `assetUrl()`，不要把 `/texts/...` 这类裸根路径写进代码——线上应用挂在 `/app/<appId>/` 下，裸路径必然 404。

## 目录结构

```
src/
├── pages/               # BooksPage（书架 + 阅读器）、PracticePage、ReviewPage、CommunityPage、MusicPage、AccountPage…
├── data/                # books.ts（书单）、book-chapters.ts（目录）、book-texts.ts（分章加载）、questions-*.ts（题库）
├── lib/                 # auth、community、assets 等
public/
├── texts/<bookId>/nnn.txt   # 分章正文，段落空行分隔
└── audio/                   # 电台音频
scripts/
├── books/               # 正文生成脚本
└── bank/                # 题库抓取 / 导入 / 合并管线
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

题库管线：`scripts/bank/fetch_sources.sh` 下载原始数据 → 各 `import_*.py` 归一化 → `merge_bank.py` 校验、去重、排序并输出 `src/data/questions-*.ts`。

## 说明

- 当前数据层是纯前端 localStorage（账号、帖子、错题、进度都存本地），换设备不通用；接后端需要把 `src/lib/auth.ts`、`src/lib/community.ts` 换成远程接口。
- 教材不在站内放正文，书架底部只给官方平台电子课本入口。
