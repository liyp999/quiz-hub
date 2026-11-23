// EXPORTS: ITune, TUNES

/** 华语金曲只排曲目，不带音源：需要用户导入自己拥有的音频文件 */
export interface ITune {
  id: string;
  title: string;
  artist: '周杰伦' | '王力宏';
  note: string;
  tone: string;
}

export const TUNES: ITune[] = [
  {
    id: 'jay-qingtian',
    title: '晴天',
    artist: '周杰伦',
    note: '校园叙事的那首，副歌一响就想摊开卷子。',
    tone: 'bg-chart-1',
  },
  {
    id: 'jay-daoxiang',
    title: '稻香',
    artist: '周杰伦',
    note: '轻快民谣，适合从一个整卷开始往下刷。',
    tone: 'bg-chart-3',
  },
  {
    id: 'jay-qilixiang',
    title: '七里香',
    artist: '周杰伦',
    note: '夏天味道的旋律，当背景音不抢注意力。',
    tone: 'bg-chart-2',
  },
  {
    id: 'jay-yequ',
    title: '夜曲',
    artist: '周杰伦',
    note: '情绪偏低的钢琴，夜里刷题刚好。',
    tone: 'bg-chart-5',
  },
  {
    id: 'jay-yifuzhiming',
    title: '以父之名',
    artist: '周杰伦',
    note: '弦乐铺得长，适合做需要沉下去的长题。',
    tone: 'bg-chart-4',
  },
  {
    id: 'jay-gaobai',
    title: '告白气球',
    artist: '周杰伦',
    note: '轻松的甜歌，错题间隙换口气。',
    tone: 'bg-chart-1',
  },
  {
    id: 'jay-shuohaobuku',
    title: '说好不哭',
    artist: '周杰伦',
    note: '慢板情歌，复盘错题的时候放。',
    tone: 'bg-chart-2',
  },
  {
    id: 'jay-mojito',
    title: 'Mojito',
    artist: '周杰伦',
    note: '拉丁节奏，状态沉的时候提一提神。',
    tone: 'bg-chart-3',
  },
  {
    id: 'lee-woyao',
    title: '唯一',
    artist: '王力宏',
    note: '早期代表作，旋律干净不吵。',
    tone: 'bg-chart-1',
  },
  {
    id: 'lee-dachengxiaogao',
    title: '大城小爱',
    artist: '王力宏',
    note: '城市感的轻快情歌，适合开局热手。',
    tone: 'bg-chart-2',
  },
  {
    id: 'lee-nibuzhidao',
    title: '你不知道的事',
    artist: '王力宏',
    note: '慢板，边听边整理错题笔记合适。',
    tone: 'bg-chart-5',
  },
  {
    id: 'lee-womendege',
    title: '我们的歌',
    artist: '王力宏',
    note: '怀旧感强，长时间专注也不腻。',
    tone: 'bg-chart-3',
  },
  {
    id: 'lee-gaishizhixing',
    title: '盖世英雄',
    artist: '王力宏',
    note: '节奏强，卡住的时候提神用。',
    tone: 'bg-chart-4',
  },
  {
    id: 'lee-luoyeguigen',
    title: '落叶归根',
    artist: '王力宏',
    note: '情绪浓，深夜自习放这首很应景。',
    tone: 'bg-chart-1',
  },
  {
    id: 'lee-yuanfen',
    title: '缘分一道桥',
    artist: '王力宏',
    note: '大编制、冲击力强，想冲一套难题时用。',
    tone: 'bg-chart-2',
  },
  {
    id: 'lee-aini',
    title: '爱你等于爱自己',
    artist: '王力宏',
    note: '老歌的轻快感，节奏一起来状态就顺。',
    tone: 'bg-chart-3',
  },
];
