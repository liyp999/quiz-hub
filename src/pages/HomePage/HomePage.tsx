import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ChevronDown, Layers, Radio } from 'lucide-react';
import {
  QUESTION_MAP,
  STAGES,
  TOTAL,
  ensureStages,
  gradeGroups,
  questionMeta,
  stageLoaded,
  stageMeta,
  stageOfQuestionId,
  stageTotal,
  subjectTotals,
} from '@/data/catalog';
import type { StageId } from '@/data/catalog';
import AnnouncementBar from '@/components/AnnouncementBar';
import { readAnswers, todayStats, wrongList } from '@/lib/progress';
import { readPosts } from '@/lib/community';
import StageTabs from './sections/StageTabs';
import SubjectCard from './sections/SubjectCard';

export default function HomePage() {
  const navigate = useNavigate();
  const [today] = useState(todayStats);
  const [wrong] = useState(wrongList);
  const [answers] = useState(readAnswers);
  const [posts] = useState(readPosts);
  const [stage, setStage] = useState<StageId>('primary');
  // 最近错题只用前 3 条题干：按题目 ID 前缀只加载涉及的学段，
  // 不再在首页挂载时拉全量 6 个题库（约 4MB）。统计走轻量索引，无需题库。
  const [bankReady, setBankReady] = useState(false);
  useEffect(() => {
    const stages = [
      ...new Set(
        wrong
          .slice(0, 3)
          .map((entry) => stageOfQuestionId(entry.id))
          .filter((s): s is StageId => s !== null),
      ),
    ];
    if (!stages.length) return;
    if (stages.every(stageLoaded)) {
      setBankReady(true);
      return;
    }
    let alive = true;
    void ensureStages(stages)
      .then(() => alive && setBankReady(true))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const recentWrong = wrong.slice(0, 3);
  const rate = today.answered > 0 ? Math.round((today.correct / today.answered) * 100) : null;
  const stageInfo = stageMeta(stage);
  const subjects = subjectTotals(stage);
  const subjectCount = STAGES.reduce((acc, s) => acc + s.subjects.length, 0);
  const pairs = subjects.reduce((acc, item) => acc + item.grades, 0);

  const open = (subject: string, grade?: string) => {
    const query = new URLSearchParams({ stage, subject });
    if (grade) query.set('grade', grade);
    navigate(`/practice?${query.toString()}`);
  };

  return (
    <div className="mx-auto max-w-5xl px-5 md:px-10">
      <section className="relative -mx-5 overflow-hidden px-5 pb-16 pt-9 md:-mx-10 md:px-10 md:pt-14">
        <div className="pointer-events-none absolute inset-x-8 top-0 h-px hairline-glow" />
        <div className="pointer-events-none absolute -left-16 top-4 size-[560px] rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--primary)_14%,transparent),transparent_72%)] blur-2xl" />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.18em] text-foreground/80">
            <span className="size-1.5 animate-pulse rounded-full bg-primary shadow-[0_0_12px_var(--primary)]" />
            NIGHT STUDY · 自习室
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/music"
              className="glass flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
            >
              <Radio className="size-3.5 text-primary" />
              边做题边听点声音
            </Link>
          </div>
        </div>

        <h1 className="mt-8 max-w-2xl text-[2.15rem] leading-[1.16] text-foreground md:text-[3.35rem] md:leading-[1.12]">
          先选学段，
          <br />
          再挑
          <span className="text-aurora">科目和年级</span>
        </h1>

        <p className="mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground">
          学前到高三按教材分年级编排，大学四六级、考研、行测与技术面试另成两块。每一科都能看清自己练的是几年级、哪一块知识点。
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="glass flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80">
            <Layers className="size-3 text-primary" />
            {STAGES.length} 个学段
          </span>
          <span className="glass rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80">
            {subjectCount} 个科目
          </span>
          <span className="glass rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80">
            {TOTAL} 道题
          </span>
          <span className="glass rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80">
            {wrong.length} 道待复习
          </span>
        </div>

        <div className="mt-9 flex items-end justify-between gap-4 border-t border-border/50 pt-5">
          <div>
            <p className="font-serif text-[15px] leading-relaxed text-foreground/85">
              「星光不问赶路人，时光不负有心人。」
            </p>
            <p className="mt-1 font-mono text-[10px] tracking-[0.16em] text-muted-foreground">
              DAILY LINE · 每日一句
            </p>
          </div>
          <a
            href="#subjects"
            className="hidden shrink-0 flex-col items-center gap-1 text-[10px] tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground sm:flex"
          >
            向下滚动
            <ChevronDown className="size-4 animate-bounce text-primary" />
          </a>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 overflow-hidden">
          <svg viewBox="0 0 1440 90" preserveAspectRatio="none" className="h-full w-full">
            <path
              d="M0,44 C220,92 420,4 720,30 C1010,55 1210,92 1440,38 L1440,90 L0,90 Z"
              className="fill-card/25"
            />
            <path
              d="M0,44 C220,92 420,4 720,30 C1010,55 1210,92 1440,38"
              fill="none"
              className="stroke-primary/30"
              strokeWidth="1.2"
            />
          </svg>
        </div>
      </section>

      <div className="glass grid grid-cols-3 divide-x divide-border/60 rounded-2xl">
        <div className="px-4 py-4">
          <p className="font-mono text-2xl text-foreground md:text-3xl">{today.answered}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">今日已答</p>
        </div>
        <div className="px-4 py-4 md:px-6">
          <p className="font-mono text-2xl text-primary md:text-3xl">
            {rate === null ? '—' : `${rate}%`}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">今日正确率</p>
        </div>
        <div className="px-4 py-4 md:px-6">
          <p className="font-mono text-2xl text-accent md:text-3xl">{wrong.length}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">待复习错题</p>
        </div>
      </div>

      <AnnouncementBar />

      <section id="subjects" className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] tracking-[0.16em] text-muted-foreground">
              STAGE · SUBJECT · GRADE
            </p>
            <h2 className="mt-1.5 text-2xl text-foreground">按学段挑科目</h2>
          </div>
          <p className="text-xs text-muted-foreground">点年级直接进对应练习，只练这一册</p>
        </div>

        <div className="mt-5">
          <StageTabs active={stage} onChange={setStage} />
        </div>

        <div className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-l-2 border-primary/60 pl-3.5">
          <p className="text-lg text-foreground">{stageInfo.name}</p>
          <p className="font-mono text-[11px] text-muted-foreground">{stageInfo.tag}</p>
          <p className="text-xs leading-relaxed text-muted-foreground">{stageInfo.intro}</p>
          <p className="ml-auto font-mono text-[11px] text-primary/85">{stageTotal(stage)} 道题</p>
        </div>

        <div className="mt-4 grid auto-rows-fr gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map(({ subject, total }) => (
            <SubjectCard
              key={`${stage}-${subject.id}`}
              stage={stage}
              subject={subject}
              total={total}
              gradeRows={gradeGroups(stage, subject.id).map((row) => ({
                id: row.grade.id,
                name: row.grade.name,
                total: row.total,
              }))}
              doneIds={answers}
              onOpen={(grade) => open(subject.id, grade)}
            />
          ))}
        </div>

        <p className="mt-3 font-mono text-[10.5px] tracking-[0.06em] text-muted-foreground">
          {subjects.length} 个科目 · 覆盖 {pairs} 个「科目 × 年级」组合
        </p>
      </section>

      {bankReady && recentWrong.length > 0 ? (
        <section className="mt-12">
          <div className="flex items-end justify-between">
            <h2 className="text-xl text-foreground">最近错的三道</h2>
            <Link
              to="/review"
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              进错题本 <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
          <ul className="glass mt-3 divide-y divide-border/60 rounded-2xl px-5">
            {recentWrong.map((entry) => {
              const question = QUESTION_MAP[entry.id];
              if (!question) return null;
              const meta = questionMeta(question);
              return (
                <li key={entry.id}>
                  <Link to="/review" className="group flex items-center gap-4 py-3.5">
                    <span className="w-[136px] shrink-0 truncate font-mono text-[10px] text-muted-foreground">
                      {meta.stageName}·{meta.gradeName}·{meta.subjectName}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm text-foreground transition-colors group-hover:text-primary">
                      {question.stem}
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="mt-12">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-xl text-foreground">交流区在聊什么</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              方法、错题归因、作息安排，都可以摆到桌面上聊。
            </p>
          </div>
          <Link
            to="/community"
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            进交流区 <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
        <ul className="glass mt-3 divide-y divide-border/60 rounded-2xl px-5">
          {posts.slice(0, 3).map((post) => (
            <li key={post.id}>
              <Link to="/community" className="group flex items-center gap-4 py-3.5">
                <span className="font-mono text-[10px] text-muted-foreground">{post.author}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-foreground transition-colors group-hover:text-primary">
                  {post.title}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {post.replies.length} 回复
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-12 border-t border-border/50 pt-4 text-[11px] leading-relaxed text-muted-foreground">
        答题记录与错题本跟着账号走，换设备登录也能接着练；播放音量等偏好按本机设置。
      </p>
    </div>
  );
}
