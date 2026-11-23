// EXPORTS: STAGES, QUESTIONS, QUESTION_MAP, questionsOf, subjectQuestions, stageQuestions,
// gradeGroups, topicGroups, subjectTotals, stageTotal, questionMeta, questionTag

import type { IGrade, ISubject, StageId } from './taxonomy';
import { gradeName, stageMeta, subjectMeta, topicLabel } from './taxonomy';
import type { IQuestion } from './types';
import { PRESCHOOL_QUESTIONS } from './questions-preschool';
import { PRIMARY_QUESTIONS } from './questions-primary';
import { JUNIOR_QUESTIONS } from './questions-junior';
import { SENIOR_QUESTIONS } from './questions-senior';
import { COLLEGE_QUESTIONS } from './questions-college';
import { CAREER_QUESTIONS } from './questions-career';

export { STAGES, TOPIC_LABELS, stageMeta, subjectMeta, gradeName, topicLabel } from './taxonomy';
export type { IGrade, ISubject, IStage, StageId } from './taxonomy';

const STAGE_BANKS: Record<StageId, IQuestion[]> = {
  preschool: PRESCHOOL_QUESTIONS,
  primary: PRIMARY_QUESTIONS,
  junior: JUNIOR_QUESTIONS,
  senior: SENIOR_QUESTIONS,
  college: COLLEGE_QUESTIONS,
  career: CAREER_QUESTIONS,
};

export const QUESTIONS: IQuestion[] = [
  ...PRESCHOOL_QUESTIONS,
  ...PRIMARY_QUESTIONS,
  ...JUNIOR_QUESTIONS,
  ...SENIOR_QUESTIONS,
  ...COLLEGE_QUESTIONS,
  ...CAREER_QUESTIONS,
];

export const QUESTION_MAP: Record<string, IQuestion> = QUESTIONS.reduce(
  (acc, q) => {
    acc[q.id] = q;
    return acc;
  },
  {} as Record<string, IQuestion>,
);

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
  return meta.grades
    .map((grade) => ({
      grade,
      total: subjectQuestions(stage, subject).filter((q) => q.grade === grade.id).length,
    }))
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
    const rows = subjectQuestions(stage, subject.id);
    return {
      subject,
      total: rows.length,
      grades: new Set(rows.map((q) => q.grade)).size,
    };
  });
}

export function stageTotal(stage: StageId): number {
  return stageQuestions(stage).length;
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
