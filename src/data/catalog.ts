// EXPORTS: STAGES, QUESTIONS, QUESTION_MAP, questionsOf, subjectQuestions, stageQuestions,
// gradeGroups, topicGroups, subjectTotals, stageTotal, questionMeta, questionTag,
// ensureCatalog, ensureStages, stageLoaded, stageOfQuestionId
//
// 题目目录：题库通过 banks.ts 按学段动态加载，不进首屏 bundle。
// 首页用 ensureStages() 只拉涉及到的学段；刷题/错题页用 ensureCatalog() 拉全量。
// 未加载的学段同步 API 返回空，加载后自动填充。

import type { IGrade, ISubject, StageId } from './taxonomy';
import { gradeName, stageMeta, subjectMeta, topicLabel } from './taxonomy';
import type { IQuestion } from './types';
import { ALL_STAGES, loadStage } from './banks';
import { TOTAL_QUESTIONS, STAGE_TOTALS, SUBJECT_TOTALS } from './catalog-stats';

export { STAGES, TOPIC_LABELS, stageMeta, subjectMeta, gradeName, topicLabel } from './taxonomy';
export type { IGrade, ISubject, IStage, StageId } from './taxonomy';

const STAGE_BANKS: Record<StageId, IQuestion[]> = {
  preschool: [], primary: [], junior: [], senior: [], college: [], career: [],
};

export let QUESTIONS: IQuestion[] = [];
export let QUESTION_MAP: Record<string, IQuestion> = {};

// 题量统计走轻量索引，无需等待题库 chunk
export const TOTAL = TOTAL_QUESTIONS;

const loadedStages = new Set<StageId>();
const stagePending = new Map<StageId, Promise<void>>();
const listeners = new Set<() => void>();

/** 全部学段是否都已加载（同步读取）。 */
export function catalogReady(): boolean {
  return loadedStages.size === ALL_STAGES.length;
}

/** 某个学段是否已加载。 */
export function stageLoaded(stage: StageId): boolean {
  return loadedStages.has(stage);
}

/** 订阅"全部学段就绪"事件，供需要全量题目的页面刷新。返回取消订阅函数。 */
export function onCatalogReady(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** 把某学段的题目并入索引，刷新扁平数组与 ID 映射。 */
function absorb(stage: StageId, rows: IQuestion[]) {
  loadedStages.add(stage);
  STAGE_BANKS[stage] = rows;
  QUESTIONS = ALL_STAGES.flatMap((s) => STAGE_BANKS[s]);
  const map = QUESTION_MAP as Record<string, IQuestion>;
  for (const q of rows) map[q.id] = q;
}

/** 加载指定学段（幂等，并发只下载一次）。 */
export function ensureStages(stages: StageId[]): Promise<void> {
  const unique = [...new Set(stages)];
  return Promise.all(unique.map(loadOneStage)).then(() => undefined);
}

function loadOneStage(stage: StageId): Promise<void> {
  let pending = stagePending.get(stage);
  if (!pending) {
    pending = loadStage(stage)
      .then((rows) => {
        absorb(stage, rows);
        if (catalogReady()) listeners.forEach((listener) => listener());
      })
      .catch((err) => {
        stagePending.delete(stage);
        throw err;
      });
    stagePending.set(stage, pending);
  }
  return pending;
}

/** 等待全部题库加载完成。重复调用返回同一个 Promise。 */
export function ensureCatalog(): Promise<void> {
  return ensureStages(ALL_STAGES);
}

const ID_PREFIX: Array<[string, StageId]> = [
  ['pre', 'preschool'],
  ['pri', 'primary'],
  ['jun', 'junior'],
  ['sen', 'senior'],
  ['col', 'college'],
  ['car', 'career'],
];

/** 由题目 ID 前缀推断学段，用于只加载需要的题库（无需先加载题库）。 */
export function stageOfQuestionId(id: string): StageId | null {
  const hit = ID_PREFIX.find(([prefix]) => id.startsWith(`${prefix}-`));
  return hit ? hit[1] : null;
}

export function stageQuestions(stage: StageId): IQuestion[] {
  return STAGE_BANKS[stage] ?? [];
}

export function subjectQuestions(stage: StageId, subject: string): IQuestion[] {
  return stageQuestions(stage).filter((q) => q.subject === subject);
}

/** 取题：学段 + 科目必填，年级 / 知识点可选。 */
export function questionsOf(
  stage: StageId,
  subject: string,
  grade?: string | null,
  topic?: string | null,
): IQuestion[] {
  return stageQuestions(stage).filter(
    (q) =>
      q.subject === subject &&
      (!grade || q.grade === grade) &&
      (!topic || q.topic === topic),
  );
}

/** 某科目下每个年级各有多少题（按大纲顺序，过滤掉 0 题的年级）。 */
export function gradeGroups(stage: StageId, subject: string): Array<{ grade: IGrade; total: number }> {
  const meta = subjectMeta(stage, subject);
  if (!meta) return [];
  const byGrade = SUBJECT_TOTALS[stage]?.[subject]?.byGrade ?? {};
  return meta.grades
    .map((grade) => ({ grade, total: byGrade[grade.id] ?? 0 }))
    .filter((item) => item.total > 0);
}

/** 知识点分组，可按年级收窄。 */
export function topicGroups(
  stage: StageId,
  subject: string,
  grade?: string | null,
): Array<{ topic: string; label: string; total: number }> {
  const map = new Map<string, number>();
  questionsOf(stage, subject, grade).forEach((q) => {
    map.set(q.topic, (map.get(q.topic) ?? 0) + 1);
  });
  return [...map.entries()]
    .map(([topic, total]) => ({ topic, label: topicLabel(topic), total }))
    .sort((a, b) => b.total - a.total);
}

/** 学段下每个科目的题量与覆盖年级数。 */
export function subjectTotals(stage: StageId): Array<{ subject: ISubject; total: number; grades: number }> {
  return stageMeta(stage).subjects.map((subject) => {
    const row = SUBJECT_TOTALS[stage]?.[subject.id];
    return {
      subject,
      total: row?.total ?? 0,
      grades: row ? Object.keys(row.byGrade).length : 0,
    };
  });
}

export function stageTotal(stage: StageId): number {
  return STAGE_TOTALS[stage] ?? 0;
}

export interface IQuestionMeta {
  stageName: string;
  subjectName: string;
  gradeName: string;
  topicLabel: string;
  tag: string;
}

export function questionMeta(question: IQuestion): IQuestionMeta {
  const stage = stageMeta(question.stage);
  const subject = subjectMeta(question.stage, question.subject);
  const grade = gradeName(question.stage, question.subject, question.grade);
  const label = topicLabel(question.topic);
  return {
    stageName: stage.name,
    subjectName: subject?.name ?? question.subject,
    gradeName: grade,
    topicLabel: label,
    tag: `${stage.name} · ${grade} · ${subject?.name ?? question.subject}`,
  };
}

/** 单行标签：小学 · 五年级 · 数学 · 小数与分数 */
export function questionTag(question: IQuestion): string {
  const meta = questionMeta(question);
  return `${meta.tag} · ${meta.topicLabel}`;
}
