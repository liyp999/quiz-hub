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
  options: string[];
  answer: number;
  explanation: string;
  level: IQuestionLevel;
}
