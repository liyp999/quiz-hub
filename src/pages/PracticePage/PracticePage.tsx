import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, AudioLines } from 'lucide-react';
import {
  QUESTION_MAP,
  gradeGroups,
  questionsOf,
  stageMeta,
  subjectMeta,
  topicLabel,
} from '@/data/catalog';
import type { StageId } from '@/data/catalog';
import type { IQuestion } from '@/data/types';
import { recordAttempt, wrongList } from '@/lib/progress';
import { useCatalogReady } from '@/lib/use-catalog';
import { cn } from '@/lib/utils';
import QuestionCard from './sections/QuestionCard';
import SessionResult from './sections/SessionResult';

function questionsFromWrong(ids: string[]): IQuestion[] {
  return ids.map((id) => QUESTION_MAP[id]).filter((q): q is IQuestion => Boolean(q));
}

export default function PracticePage() {
  const catalogReady = useCatalogReady();
  const [params] = useSearchParams();
  const stageParam = params.get('stage');
  const subjectParam = params.get('subject');
  const grade = params.get('grade');
  const topic = params.get('topic');
  const isWrongDrill = params.get('source') === 'wrong';

  const [wrongIds] = useState(() => (isWrongDrill ? wrongList().map((w) => w.id) : []));

  const stage = stageMeta((stageParam ?? 'primary') as StageId);
  const subject = subjectMeta(stage.id, subjectParam ?? '');
  const valid = Boolean(subjectParam && subject);

  const questions = isWrongDrill
    ? questionsFromWrong(wrongIds)
    : valid
      ? questionsOf(stage.id, subjectParam!, grade, topic)
      : [];

  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [pick, setPick] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);

  const current = questions[index];
  const recorded = current ? answers[current.id] : undefined;
  const revealed = recorded !== undefined;
  const shown = revealed ? recorded : pick;

  const gradeName =
    grade && subject
      ? (subject.grades.find((g) => g.id === grade)?.name ?? grade)
      : null;

  const heading = isWrongDrill
    ? '错题重做'
    : subject
      ? `${stage.name} · ${gradeName ?? '全部年级'} · ${subject.name}`
      : '练习';

  const scope = topic ? `知识点：${topicLabel(topic)}` : '';

  const gradeRows = valid && subject ? gradeGroups(stage.id, subject.id) : [];

  const scopeLink = (g?: string) => {
    const query = new URLSearchParams({ stage: stage.id, subject: subjectParam ?? '' });
    if (g) query.set('grade', g);
    if (topic) query.set('topic', topic);
    return `/practice?${query.toString()}`;
  };

  const confirm = () => {
    if (!current || pick === null || revealed) return;
    setAnswers((prev) => ({ ...prev, [current.id]: pick }));
    recordAttempt(current.id, pick, pick === current.answer);
  };

  const goNext = () => {
    setPick(null);
    if (index + 1 >= questions.length) {
      setFinished(true);
      return;
    }
    setIndex(index + 1);
  };

  const restart = () => {
    setAnswers({});
    setPick(null);
    setIndex(0);
    setFinished(false);
  };

  // 键盘答题：数字 1-9 或字母 A-F 选选项，Enter 确认/下一题。
  // 输入框、可编辑区域以及已聚焦的按钮不接管，避免干扰浏览器默认行为。
  useEffect(() => {
    if (finished || !current) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable ||
          /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) ||
          target.closest('button, a, [role="button"]'))
      ) {
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        if (revealed) {
          setPick(null);
          if (index + 1 >= questions.length) setFinished(true);
          else setIndex(index + 1);
        } else if (pick !== null) {
          setAnswers((prev) => ({ ...prev, [current.id]: pick }));
          recordAttempt(current.id, pick, pick === current.answer);
        }
        return;
      }
      if (revealed) return;

      const digit = /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : null;
      const letter = /^[a-fA-F]$/.test(e.key) ? e.key.toUpperCase().charCodeAt(0) - 65 : null;
      const opt = digit ?? letter;
      if (opt !== null && opt < current.options.length) {
        e.preventDefault();
        setPick(opt);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, revealed, finished, pick, index, questions.length]);

  if (!catalogReady) {
    return (
      <div className="grid min-h-[60vh] place-items-center px-5">
        <div className="flex flex-col items-center gap-3">
          <span className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span className="font-mono text-[11px] tracking-widest text-muted-foreground">
            题库加载中
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-5 pt-8 md:px-8 md:pt-12">
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          返回题库
        </Link>
        <Link
          to="/music"
          className="flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <AudioLines className="size-3.5" />
          电台
        </Link>
      </div>

      {questions.length === 0 ? (
        <div className="mt-12 rounded-xl border border-dashed border-border p-8 text-center">
          <p className="font-serif text-xl text-foreground">这里还没有题目</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {isWrongDrill
              ? '错题本是空的——先去刷几道，答错的题会自动记下来。'
              : '换一个科目，或者回到题库首页重新选学段与年级。'}
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground"
          >
            回到题库
          </Link>
        </div>
      ) : finished ? (
        <SessionResult title={heading} questions={questions} answers={answers} onRestart={restart} />
      ) : (
        <>
          <div className="mt-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-sm bg-secondary px-2 py-0.5 font-mono text-[10px] tracking-[0.1em] text-muted-foreground">
                {stage.name}
              </span>
              {gradeName ? (
                <span className="rounded-sm bg-primary/12 px-2 py-0.5 text-[11px] text-primary">
                  {gradeName}
                </span>
              ) : null}
              {subject ? (
                <span className="text-[13px] text-foreground">{subject.name}</span>
              ) : null}
              <span className="ml-auto font-mono text-[11px] text-muted-foreground">
                {questions.length} 题
              </span>
            </div>
            <h1 className="mt-2.5 text-xl leading-snug text-foreground md:text-2xl">
              {heading}
            </h1>
            {scope ? (
              <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">{scope}</p>
            ) : null}

            {!isWrongDrill && gradeRows.length > 1 ? (
              <div className="no-scrollbar mt-4 flex gap-1.5 overflow-x-auto pb-1">
                <Link
                  to={scopeLink()}
                  className={cn(
                    'shrink-0 rounded-full border px-3 py-1 text-[11.5px] transition-colors',
                    !grade
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border text-muted-foreground hover:border-primary hover:text-foreground',
                  )}
                >
                  全部年级
                </Link>
                {gradeRows.map((row) => (
                  <Link
                    key={row.grade.id}
                    to={scopeLink(row.grade.id)}
                    className={cn(
                      'shrink-0 rounded-full border px-3 py-1 text-[11.5px] transition-colors',
                      grade === row.grade.id
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border text-muted-foreground hover:border-primary hover:text-foreground',
                    )}
                  >
                    {row.grade.name}
                    <span className="ml-1 font-mono text-[10px] opacity-70">{row.total}</span>
                  </Link>
                ))}
              </div>
            ) : null}

            <div className="mt-5 flex gap-1">
              {questions.map((q, i) => {
                const answered = answers[q.id] !== undefined;
                const right = answered && answers[q.id] === q.answer;
                return (
                  <span
                    key={q.id}
                    className={cn(
                      'h-1.5 flex-1 rounded-full transition-colors',
                      answered
                        ? right
                          ? 'bg-primary'
                          : 'bg-destructive'
                        : i === index
                          ? 'bg-accent'
                          : 'bg-border',
                    )}
                  />
                );
              })}
            </div>
          </div>

          {current ? (
            <QuestionCard
              key={current.id}
              question={current}
              order={index + 1}
              total={questions.length}
              selected={shown ?? null}
              revealed={revealed}
              isLast={index + 1 >= questions.length}
              onPick={(option) => {
                if (revealed) return;
                setPick(option);
              }}
              onConfirm={confirm}
              onNext={goNext}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
