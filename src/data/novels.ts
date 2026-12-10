// 小说浏览区：复用站内已有的公版小说全文，不重复存储正文。
// 每本小说的 id 对应 books.ts 中的 IBook.id，点击后进入已有阅读器 /books/:id。
// 只收录叙事类作品（古典小说、神魔、志怪、现代小说），诗词、蒙学、史传、工艺类不在此列。
export type NovelKind = '古典小说' | '神魔志怪' | '讽刺小说' | '现代小说' | '谴责小说';

export interface INovel {
  id: string; // 对应 books.ts 的书目 id
  kind: NovelKind;
  origin: string; // 朝代 / 年代
  chapters: number; // 可读章节数
  hook: string; // 一句导读，区别于书架空表
  accent: string; // 卡片主色（CSS 变量或色值）
}

export const NOVEL_KINDS: NovelKind[] = [
  '古典小说',
  '神魔志怪',
  '讽刺小说',
  '谴责小说',
  '现代小说',
];

export const NOVELS: INovel[] = [
  {
    id: 'sen-ch-3',
    kind: '古典小说',
    origin: '清 · 曹雪芹',
    chapters: 120,
    hook: '四大家族的兴衰里，每个人物都活成了自己的性格。',
    accent: '#c98b9b',
  },
  {
    id: 'jun-ch-10',
    kind: '古典小说',
    origin: '明 · 罗贯中',
    chapters: 120,
    hook: '群雄逐鹿到三分归晋，看乱世里谋略与义气怎么纠缠。',
    accent: '#c8a25e',
  },
  {
    id: 'jun-ch-9',
    kind: '古典小说',
    origin: '明 · 施耐庵',
    chapters: 120,
    hook: '一百单八将上梁山，每个人都有自己的一段江湖。',
    accent: '#b9804a',
  },
  {
    id: 'jun-ch-15',
    kind: '神魔志怪',
    origin: '明 · 许仲琳',
    chapters: 100,
    hook: '哪吒闹海、姜子牙封神，神魔世界里的一场改朝换代。',
    accent: '#a98bd0',
  },
  {
    id: 'jun-ch-7',
    kind: '神魔志怪',
    origin: '清 · 蒲松龄',
    chapters: 12,
    hook: '狐鬼花妖的故事，短则几百字，读完总有余味。',
    accent: '#8fa9c4',
  },
  {
    id: 'jun-ch-13',
    kind: '讽刺小说',
    origin: '清 · 李汝珍',
    chapters: 100,
    hook: '海外游历与才女群像，借奇境讽人世。',
    accent: '#9fb98a',
  },
  {
    id: 'jun-ch-8',
    kind: '讽刺小说',
    origin: '清 · 吴敬梓',
    chapters: 56,
    hook: '范进中举、严监生临终，科举时代的人情百态。',
    accent: '#c2a473',
  },
  {
    id: 'jun-ch-14',
    kind: '谴责小说',
    origin: '清 · 刘鹗',
    chapters: 20,
    hook: '大明湖听书、黄河结冰，晚清社会的山河与人心。',
    accent: '#7fa6a0',
  },
  {
    id: 'jun-ch-6',
    kind: '现代小说',
    origin: '1930s · 鲁迅',
    chapters: 15,
    hook: '孔乙己、阿Q、狂人，几笔就勾出一个时代的人物。',
    accent: '#a2a2b8',
  },
  {
    id: 'sen-ch-4',
    kind: '现代小说',
    origin: '1920s · 鲁迅',
    chapters: 11,
    hook: '《祝福》《伤逝》，看透人世后的冷与稳。',
    accent: '#9aa5b1',
  },
];

export function novelsOf(kind?: NovelKind | '' | null): INovel[] {
  if (!kind) return NOVELS;
  return NOVELS.filter((n) => n.kind === kind);
}
