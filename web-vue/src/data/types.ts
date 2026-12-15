// EXPORTS: StageId, IQuestion, IQuestionLevel

import type { StageId } from './taxonomy';

export type { StageId } from './taxonomy';

export type IQuestionLevel = '基础' | '进阶' | '挑战';

export interface IQuestion {
  id: string;
  stage: StageId;
  subject: string;
  grade: string;
  topic: string;
  stem: string;
  /** 题干配图（可直接用于 img src 的站内 URL），仅管理员补充的题目可能有 */
  image?: string;
  options: string[];
  answer: number;
  explanation: string;
  level: IQuestionLevel;
}
