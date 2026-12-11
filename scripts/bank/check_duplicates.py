"""检测题库中的重复 / 近似重复题，只输出报告，不改动题库文件。

用法：python scripts/bank/check_duplicates.py

近似重复只作提示：同题干但选项/答案不同的题不一定是冗余，需人工确认后再决定是否清理。
"""

from __future__ import annotations

import os
import re
import sys
from collections import defaultdict
from difflib import SequenceMatcher

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_stats import BANKS, load_bank  # noqa: E402

SIM_THRESHOLD = 0.92
SHOW = 20


def normalize(stem: str) -> str:
    """去掉空白与常见标点，大小写归一，便于比较题干。"""
    return re.sub(r"[\s，。？！、；：\"'“”‘’（）()【】\[\],.\?\!;:·—\-_]", "", stem).lower()


def main() -> None:
    rows: list[dict] = []
    for name in BANKS:
        for q in load_bank(name):
            stem = str(q.get("stem", ""))
            if stem:
                rows.append(
                    {"id": q.get("id", ""), "bank": name, "stem": stem, "norm": normalize(stem)}
                )
    print(f"扫描题目: {len(rows)} 道 / {len(BANKS)} 个题库")

    exact: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        exact[r["norm"]].append(r)
    exact_groups = [g for g in exact.values() if len(g) > 1]
    redundant = sum(len(g) - 1 for g in exact_groups)
    print(f"归一化后完全重复: {len(exact_groups)} 组，共 {redundant} 道冗余题")
    for g in exact_groups[:SHOW]:
        print("  ", ", ".join(x["id"] for x in g), "|", g[0]["stem"][:48])

    # 近似重复：按归一化题干前 10 字分桶，只在桶内两两比较
    buckets: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        if len(r["norm"]) >= 8:
            buckets[r["norm"][:10]].append(r)

    exact_norms = {g[0]["norm"] for g in exact_groups}
    near: list[tuple[float, dict, dict]] = []
    for bucket in buckets.values():
        if len(bucket) < 2 or len(bucket) > 150:
            continue
        for i, a in enumerate(bucket):
            if a["norm"] in exact_norms:
                continue  # 完全重复已单独统计
            for b in bucket[i + 1 :]:
                if b["norm"] in exact_norms or a["id"] == b["id"]:
                    continue
                ratio = SequenceMatcher(None, a["norm"], b["norm"]).ratio()
                if ratio >= SIM_THRESHOLD:
                    near.append((ratio, a, b))
    near.sort(key=lambda item: -item[0])
    print(f"近似重复（相似度 ≥ {SIM_THRESHOLD}）: {len(near)} 对")
    for ratio, a, b in near[:SHOW]:
        print(f"  {ratio:.3f}  {a['id']} <> {b['id']}  | {a['stem'][:40]}")

    print("\n说明：仅检测并报告，不自动删除。近似重复可能是同题干不同选项，需人工确认。")


if __name__ == "__main__":
    main()
