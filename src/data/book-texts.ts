// 书籍在线阅读的文本登记表。
// 只有「公版 / 开放许可」的书才放全文；教材与教辅受版权保护，只给官方正版入口。
export interface IChapterText {
  title: string;
  author?: string;
  paragraphs: string[];
}

export interface IBookText {
  chapters: IChapterText[];
}

export type BookAccess = 'full' | 'official' | 'preview';

import { assetUrl } from '@/lib/assets';
import { BOOK_CHAPTERS } from './book-chapters';

export const TEXT_LOADERS: Record<string, () => Promise<{ default: IBookText }>> = {
  'pri-ch-2': () => import('./texts/tangshi'),
  'jun-ch-5': () => import('./texts/songci'),
};

// 官方免费阅读渠道（教材类只能走这类正版入口）
export const OFFICIAL_READERS = [
  {
    name: '国家中小学智慧教育平台',
    desc: '教育部官方平台，覆盖小学到高中的电子课本，免费在线阅读。',
    url: 'https://basic.smartedu.cn/tchMaterial',
  },
  {
    name: '人民教育出版社数字资源',
    desc: '人教版教材配套资源与教材介绍，可在官方渠道查阅。',
    url: 'https://www.pep.com.cn/',
  },
  {
    name: '中国国家图书馆·数字图书馆',
    desc: '持读者卡可在线阅读部分公开出版物与古籍影印本。',
    url: 'https://www.nlc.cn/',
  },
];


// 按章分片的书：目录静态声明，正文按需拉取单章
export function chapterTitlesOf(bookId: string): string[] | null {
  return BOOK_CHAPTERS[bookId] ?? null;
}

export async function loadChapter(bookId: string, index: number): Promise<string[]> {
  const url = assetUrl(`texts/${bookId}/${String(index + 1).padStart(3, '0')}.txt`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`chapter ${bookId}#${index} fetch failed`);
  const text = await res.text();
  return text
    .split(/\n\s*\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}
