# 题库生成管线

把公开数据集 + 自研生成题合并成六学段题库，输出 `src/data/questions-*.ts`。

当前规模：**8766 题 / 6 学段 / 30 科目**（其中高中 3653 题）。

## 数据来源（全部为 MIT 等可商用许可）

| 来源 | 许可 | 用途 | 产出 |
|---|---|---|---|
| [TAL-SCQ5K](https://github.com/math-eval/TAL-SCQ5K)（好未来 MathGPT） | MIT | 中小学数学竞赛单选题 | 1575 |
| [ECDICT](https://github.com/skywind3000/ECDICT) | MIT | 英汉词典（zk/gk/cet4/cet6/ky/ielts/toefl 标签） | 1725 |
| [chinese-xinhua](https://github.com/pwxcoo/chinese-xinhua) | MIT | 成语、汉字拼音 | 670 |
| [chinese-poetry](https://github.com/chinese-poetry/chinese-poetry) | MIT | 唐诗三百首、宋词三百首 | 698 |
| [AGIEval 高考真题](https://huggingface.co/datasets/dmayhem93/agieval-gaokao-biology)（8 科镜像） | MIT | 高中理化生史地政语英 | 1430 |
| [GAOKAO-Bench](https://huggingface.co/datasets/RUCAIBox/gaokao-bench)（2010–2022 高考真题，含政治） | Apache-2.0 | 高中九科完型选择题 | 1344 |
| 自研生成（sympy 校验 + 人工编写） | 自有 | 计算题、常识题、语法题、行测题 | 688 |
| 旧题库（已人工校订） | 自有 | 保留原有 1598 题、沿用原 id | 1598 |

> 商业学习软件（作业帮 / 猿辅导 / 学而思）没有开放题库 API，且需登录、有反爬与版权限制，未接入。
> 《五年高考三年模拟》《十年高考》属曲一线等出版方的版权教辅，在线版需登录付费，**不能抓取导入**；
> 高考真题本身通过 GAOKAO-Bench 这类公开数据集合法获取，覆盖面已接近 2010–2022 全国卷 + 新课标卷。
> ScienceQA（CC BY-NC-SA）、C-Eval（CC BY-NC-SA）因许可不适合商用，未采用。

## 复跑步骤

```bash
bash scripts/bank/fetch_sources.sh          # 下载原始数据到 scripts/bank/data/raw
pip install pyarrow "numpy>=2" sympy zhconv

python3 scripts/bank/import_tal.py          # 各来源 -> scripts/bank/out/*.json
python3 scripts/bank/import_english.py
python3 scripts/bank/import_poetry.py
python3 scripts/bank/import_chinese.py
python3 scripts/bank/import_exam.py
python3 scripts/bank/import_gaokao.py
python3 scripts/bank/gen_calc.py
python3 scripts/bank/gen_calc2.py
python3 scripts/bank/gen_facts_a.py
python3 scripts/bank/gen_facts_b.py
python3 scripts/bank/gen_facts_c.py
python3 scripts/bank/gen_facts_d.py

python3 scripts/bank/merge_bank.py <输出目录>   # 合并 + 校验 + 去重 -> questions-*.ts
```

`merge_bank.py` 会做：taxonomy 合法性校验、四选项互不重复、题干/选项长度、LaTeX 残留检查、
跨来源去重、按 学段/科目/年级 排序。文末 `REPAIR` / `DROP_IDS` 用于修正已知错标与缺上下文题
（例如把被误标成 `math` 的古诗题归到 `chinese`）。新增错标时在这里加一条即可，不要手改 TS。

## 扩展方式

- **加学科题量**：优先找许可清晰的公开数据集，写一个 `import_xxx.py`，输出统一结构
  `{stage, subject, grade, topic, stem, options[4], answer, explanation, level}`，
  topic 必须取自 `tax.json` 的 `TOPIC_LABELS`，grade 必须取自对应学科的 `grades`。
- **加年级**：先改 `src/data/taxonomy.ts` 与 `tax.json`，再重跑 merge。
- **保持 id 稳定**：旧题沿用原 id（`pri-001`…），新增题用 `<前缀>-x0001`，避免破坏用户本地答题记录。
