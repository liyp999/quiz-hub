"""从题库文件生成轻量统计索引 src/data/catalog-stats.ts。

首页只需要题数与分布，不需要题目正文；把统计预生成成几 KB 的索引，
首页就不必等 4MB 题库下载完才能渲染。题库变动后重新运行本脚本。
"""

from __future__ import annotations

import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA_DIR = os.path.join(ROOT, "src", "data")
BANKS = [
    "questions-preschool.ts",
    "questions-primary.ts",
    "questions-junior.ts",
    "questions-senior.ts",
    "questions-college.ts",
    "questions-career.ts",
]


def load_bank(filename: str) -> list[dict]:
    path = os.path.join(DATA_DIR, filename)
    with open(path, encoding="utf-8") as fh:
        text = fh.read()
    rows = []
    for line in text.splitlines():
        line = line.strip()
        if not line.startswith('{"id"'):
            continue
        try:
            rows.append(json.loads(line))
            continue
        except json.JSONDecodeError:
            pass
        # 少数行带 TS 字面量（如单引号 / 尾随内容），截取到首个完整对象
        depth = 0
        in_str = False
        esc = False
        end = 0
        for i, ch in enumerate(line):
            if in_str:
                if esc:
                    esc = False
                elif ch == "\\":
                    esc = True
                elif ch == '"':
                    in_str = False
                continue
            if ch == '"':
                in_str = True
            elif ch in "[{":
                depth += 1
            elif ch in "]}":
                depth -= 1
                if depth == 0:
                    end = i + 1
                    break
        if end:
            try:
                rows.append(json.loads(line[:end]))
            except json.JSONDecodeError:
                pass
    return rows


def main() -> None:
    all_rows: list[dict] = []
    for name in BANKS:
        all_rows.extend(load_bank(name))

    stage_totals: dict[str, int] = {}
    subjects: dict[str, dict[str, dict]] = {}
    for q in all_rows:
        stage, subject, grade = q["stage"], q["subject"], q["grade"]
        stage_totals[stage] = stage_totals.get(stage, 0) + 1
        s = subjects.setdefault(stage, {}).setdefault(
            subject, {"total": 0, "by_grade": {}}
        )
        s["total"] += 1
        s["by_grade"][grade] = s["by_grade"].get(grade, 0) + 1

    def dump(value) -> str:
        return json.dumps(value, ensure_ascii=False, separators=(",", ":"))

    stage_json = dump(stage_totals)
    subject_payload = {
        stage: {
            subject: {"total": data["total"], "byGrade": data["by_grade"]}
            for subject, data in rows.items()
        }
        for stage, rows in subjects.items()
    }
    subject_json = dump(subject_payload)

    content = f"""// 由 scripts/bank/gen_stats.py 生成，请勿手改。
// 轻量统计索引：首页用它展示题数与分布，无需加载题库正文。

export const TOTAL_QUESTIONS = {len(all_rows)};

export const STAGE_TOTALS: Record<string, number> = {stage_json};

export const SUBJECT_TOTALS: Record<string, Record<string, {{ total: number; byGrade: Record<string, number> }}>> = {subject_json};
"""
    out = os.path.join(DATA_DIR, "catalog-stats.ts")
    with open(out, "w", encoding="utf-8") as fh:
        fh.write(content)
    print(f"wrote {out}: {len(all_rows)} questions, {os.path.getsize(out)} bytes")


if __name__ == "__main__":
    main()
