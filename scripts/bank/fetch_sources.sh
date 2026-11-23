#!/usr/bin/env bash
# 下载题库原始数据（全部 MIT 许可，约 90MB）
set -euo pipefail
cd "$(dirname "$0")"
RAW=data/raw
mkdir -p "$RAW"/{tal,poetry,xinhua,agieval}

echo "[1/4] TAL-SCQ5K"
base=https://huggingface.co/datasets/math-eval/TAL-SCQ5K/resolve/main/TAL-SCQ5K-CN
for f in train.jsonl test.jsonl; do
  [ -f "$RAW/tal/$f" ] || curl -fL --retry 3 -o "$RAW/tal/$f" "$base/$f"
done

echo "[2/4] ECDICT"
[ -f "$RAW/ecdict.csv" ] || curl -fL --retry 3 -o "$RAW/ecdict.csv" \
  https://raw.githubusercontent.com/skywind3000/ECDICT/master/ecdict.csv

echo "[3/4] chinese-xinhua / chinese-poetry"
for f in idiom.json word.json; do
  [ -f "$RAW/xinhua/$f" ] || curl -fL --retry 3 -o "$RAW/xinhua/$f" \
    "https://raw.githubusercontent.com/pwxcoo/chinese-xinhua/master/data/$f"
done
u=https://raw.githubusercontent.com/chinese-poetry/chinese-poetry/master
[ -f "$RAW/poetry/tang.json" ] || curl -fL --retry 3 -o "$RAW/poetry/tang.json" \
  "$u/%E5%85%A8%E5%94%90%E8%AF%97/%E5%94%90%E8%AF%97%E4%B8%89%E7%99%BE%E9%A6%96.json"
[ -f "$RAW/poetry/song.json" ] || curl -fL --retry 3 -o "$RAW/poetry/song.json" \
  "$u/%E5%AE%8B%E8%AF%8D/%E5%AE%8B%E8%AF%8D%E4%B8%89%E7%99%BE%E9%A6%96.json"

echo "[4/5] GAOKAO-Bench 高考真题"
mkdir -p "$RAW/gaokao"
for f in 2010-2022_Biology_MCQs 2010-2022_Chemistry_MCQs 2010-2022_Chinese_Lang_and_Usage_MCQs \
         2010-2022_Geography_MCQs 2010-2022_History_MCQs 2010-2022_Math_I_MCQs \
         2010-2022_Math_II_MCQs 2010-2022_Physics_MCQs 2010-2022_Political_Science_MCQs \
         2010-2013_English_MCQs; do
  [ -f "$RAW/gaokao/$f.jsonl" ] || curl -sfL --retry 3 -o "$RAW/gaokao/$f.jsonl" \
    "https://huggingface.co/datasets/RUCAIBox/gaokao-bench/resolve/main/test/$f.jsonl" || true
done

echo "[5/5] AGIEval 高考真题"
for s in biology chemistry chinese english geography history mathqa physics; do
  [ -f "$RAW/agieval/$s.parquet" ] || curl -fL --retry 3 -o "$RAW/agieval/$s.parquet" \
    "https://huggingface.co/datasets/dmayhem93/agieval-gaokao-$s/resolve/main/$s.parquet"
done

echo "done -> $RAW"
