// EXPORTS: ALL_STAGES, loadStage, loadBanks, banksReady, BankBundle
//
// 题库按需加载：每个学段一个独立动态 import，不进首屏 bundle。
// 首页只需少量题干（最近错题），按学段精确加载；刷题/错题页才拉全量。
// 每个学段的 Promise 都会缓存，并发调用只下载一次。

import type { IQuestion } from './types';
import type { StageId } from './taxonomy';

export const ALL_STAGES: StageId[] = [
  'preschool', 'primary', 'junior', 'senior', 'college', 'career',
];

export interface BankBundle {
  preschool: IQuestion[];
  primary: IQuestion[];
  junior: IQuestion[];
  senior: IQuestion[];
  college: IQuestion[];
  career: IQuestion[];
}

const STAGE_LOADERS: Record<StageId, () => Promise<IQuestion[]>> = {
  preschool: () => import('./questions-preschool').then((m) => m.PRESCHOOL_QUESTIONS),
  primary: () => import('./questions-primary').then((m) => m.PRIMARY_QUESTIONS),
  junior: () => import('./questions-junior').then((m) => m.JUNIOR_QUESTIONS),
  senior: () => import('./questions-senior').then((m) => m.SENIOR_QUESTIONS),
  college: () => import('./questions-college').then((m) => m.COLLEGE_QUESTIONS),
  career: () => import('./questions-career').then((m) => m.CAREER_QUESTIONS),
};

const stageCache = new Map<StageId, Promise<IQuestion[]>>();

/** 服务端自定义题目 -> IQuestion（管理员可持续增改，叠加在静态题库之上）。 */
function customToQuestion(q: {
  id?: string; stage: string; subject: string; grade: string; topic: string;
  stem: string; options: string[]; answer: number; explanation: string; level: string;
  image?: string;
}): IQuestion {
  const rawImage = (q.image || '').trim();
  const name = rawImage.startsWith('question-assets/') ? rawImage.slice('question-assets/'.length) : '';
  return {
    id: q.id || `cus-${q.stage}-${Math.random().toString(36).slice(2)}`,
    stage: q.stage as StageId,
    subject: q.subject,
    grade: q.grade,
    topic: q.topic,
    stem: q.stem,
    image: name && !name.includes('/') ? `/api/question-assets/${encodeURIComponent(name)}` : undefined,
    options: q.options,
    answer: q.answer,
    explanation: q.explanation,
    level: (q.level === '进阶' || q.level === '挑战' ? q.level : '基础') as IQuestion['level'],
  };
}

/** 拉取该学段的管理员自定义题目；失败返回空（离线时不影响静态题库）。 */
async function customQuestions(stage: StageId): Promise<IQuestion[]> {
  try {
    const res = await fetch(`/api/custom-questions?stage=${stage}`, { headers: { 'X-No-Auth': '1' } });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.questions) ? data.questions.map(customToQuestion) : [];
  } catch {
    return [];
  }
}

/** 加载单个学段题库，结果缓存复用；失败时清缓存以便重试。 */
export function loadStage(stage: StageId): Promise<IQuestion[]> {
  let pending = stageCache.get(stage);
  if (!pending) {
    pending = Promise.all([STAGE_LOADERS[stage](), customQuestions(stage)])
      .then(([builtin, custom]) => [...builtin, ...custom])
      .catch((err) => {
        stageCache.delete(stage);
        throw err;
      });
    stageCache.set(stage, pending);
  }
  return pending;
}

/** 并行加载全部题库 chunk。 */
export function loadBanks(): Promise<BankBundle> {
  return Promise.all(ALL_STAGES.map(loadStage)).then(
    ([preschool, primary, junior, senior, college, career]) => ({
      preschool, primary, junior, senior, college, career,
    }),
  );
}

export function banksReady(): boolean {
  return stageCache.size === ALL_STAGES.length;
}
