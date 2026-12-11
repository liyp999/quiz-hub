// EXPORTS: ITune, TUNES

/** 华语轻音乐：站内自带音频，打开即听，无需用户导入 */
export interface ITune {
  id: string;
  title: string;
  artist: '晨光钢琴' | '氛围节拍';
  note: string;
  tone: string;
  /** 站内音频路径（相对 public），由 assetUrl 解析 */
  src: string;
}

export const TUNES: ITune[] = [
  {
    id: 'a1',
    title: '晨光',
    artist: '晨光钢琴',
    note: '慢板钢琴，天刚亮的那几分钟，适合从第一道题开始。',
    tone: 'bg-chart-1',
    src: 'audio/tune-morning-light.mp3',
  },
  {
    id: 'a2',
    title: '稻浪',
    artist: '晨光钢琴',
    note: '轻快分解和弦，节奏稳，适合连着刷一套卷子。',
    tone: 'bg-chart-3',
    src: 'audio/tune-rice-fragrance.mp3',
  },
  {
    id: 'a3',
    title: '夏风',
    artist: '晨光钢琴',
    note: '明亮的钢琴，当背景音不抢注意力。',
    tone: 'bg-chart-2',
    src: 'audio/tune-summer-breeze.mp3',
  },
  {
    id: 'a4',
    title: '夜曲',
    artist: '晨光钢琴',
    note: '小调钢琴，情绪安静，夜里刷题刚好。',
    tone: 'bg-chart-5',
    src: 'audio/tune-night-piano.mp3',
  },
  {
    id: 'a5',
    title: '深弦',
    artist: '晨光钢琴',
    note: '弦乐铺得长，适合需要沉下去的长题。',
    tone: 'bg-chart-4',
    src: 'audio/tune-deep-string.mp3',
  },
  {
    id: 'a6',
    title: '甜空气',
    artist: '晨光钢琴',
    note: '清脆的钟琴，错题间隙换口气。',
    tone: 'bg-chart-1',
    src: 'audio/tune-sweet-air.mp3',
  },
  {
    id: 'a7',
    title: '慢语',
    artist: '晨光钢琴',
    note: '五声音阶的慢板，复盘错题的时候放。',
    tone: 'bg-chart-2',
    src: 'audio/tune-slow-talk.mp3',
  },
  {
    id: 'a8',
    title: '拉丁步',
    artist: '晨光钢琴',
    note: '拨弦节奏，状态沉的时候提一提神。',
    tone: 'bg-chart-3',
    src: 'audio/tune-latin-step.mp3',
  },
  {
    id: 'b1',
    title: '唯一',
    artist: '氛围节拍',
    note: '干净的慢板，旋律不吵，长时间听也不腻。',
    tone: 'bg-chart-1',
    src: 'audio/tune-only-one.mp3',
  },
  {
    id: 'b2',
    title: '城光',
    artist: '氛围节拍',
    note: '城市感的轻快钟琴，适合开局热手。',
    tone: 'bg-chart-2',
    src: 'audio/tune-city-love.mp3',
  },
  {
    id: 'b3',
    title: '未说',
    artist: '氛围节拍',
    note: '慢板小调，边听边整理错题笔记合适。',
    tone: 'bg-chart-5',
    src: 'audio/tune-untold.mp3',
  },
  {
    id: 'b4',
    title: '我们的歌',
    artist: '氛围节拍',
    note: '怀旧感的弦乐，长时间专注也不腻。',
    tone: 'bg-chart-3',
    src: 'audio/tune-our-song.mp3',
  },
  {
    id: 'b5',
    title: '疾风',
    artist: '氛围节拍',
    note: '拨弦节奏强，卡住的时候提神用。',
    tone: 'bg-chart-4',
    src: 'audio/tune-hero-beat.mp3',
  },
  {
    id: 'b6',
    title: '落叶',
    artist: '氛围节拍',
    note: '情绪浓的小调，深夜自习放这首很应景。',
    tone: 'bg-chart-1',
    src: 'audio/tune-fallen-leaves.mp3',
  },
  {
    id: 'b7',
    title: '桥',
    artist: '氛围节拍',
    note: '五声弦乐，开阔，想冲一套难题时用。',
    tone: 'bg-chart-2',
    src: 'audio/tune-bridge.mp3',
  },
  {
    id: 'b8',
    title: '向阳',
    artist: '氛围节拍',
    note: '老派钟琴的轻快感，节奏一起来状态就顺。',
    tone: 'bg-chart-3',
    src: 'audio/tune-sunshine.mp3',
  },
];
