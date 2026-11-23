// EXPORTS: ITrack, TRACKS

export interface ITrack {
  id: string;
  title: string;
  artist: string;
  /** 内置曲目写相对路径如 audio/x.mp3；本地导入的是 blob: 地址 */
  src: string;
  tone: string;
  note: string;
  local?: boolean;
}

export const TRACKS: ITrack[] = [
  {
    id: 't1',
    title: '夜航灯',
    artist: '自习室电台',
    src: 'audio/night-lofi.mp3',
    tone: 'bg-chart-1',
    note: '低速电钢琴 + 磁带底噪，适合连刷一套题。',
  },
  {
    id: 't2',
    title: '傍晚的钢琴',
    artist: '自习室电台',
    src: 'audio/evening-piano.mp3',
    tone: 'bg-chart-2',
    note: '三拍子钢琴，翻错题的时候放。',
  },
  {
    id: 't3',
    title: '雨落自习室',
    artist: '自习室电台',
    src: 'audio/rain-study.mp3',
    tone: 'bg-chart-5',
    note: '窗外细雨与远处低频，长时间专注用。',
  },
  {
    id: 't4',
    title: '低频暖流',
    artist: '自习室电台',
    src: 'audio/warm-pad.mp3',
    tone: 'bg-chart-3',
    note: '和弦铺底的环境音，几乎没有旋律干扰。',
  },
  {
    id: 't5',
    title: '灯下钢琴',
    artist: '自习室电台',
    src: 'audio/lamp-piano.mp3',
    tone: 'bg-chart-2',
    note: '一盏台灯下的暖钢琴，节奏很慢，适合从头做完一套。',
  },
  {
    id: 't6',
    title: '图书馆午后',
    artist: '自习室电台',
    src: 'audio/library-afternoon.mp3',
    tone: 'bg-chart-4',
    note: '翻书声与桌椅轻响，像坐在靠窗的自习位。',
  },
  {
    id: 't7',
    title: '深夜爵士',
    artist: '自习室电台',
    src: 'audio/late-jazz.mp3',
    tone: 'bg-chart-1',
    note: '低音钢琴与懒散律动，凌晨补题的背景。',
  },
  {
    id: 't8',
    title: '咖啡馆低语',
    artist: '自习室电台',
    src: 'audio/cafe-murmur.mp3',
    tone: 'bg-chart-3',
    note: '听不清的低语和杯盏声，写论文时的白噪音。',
  },
  {
    id: 't9',
    title: '森林清晨',
    artist: '自习室电台',
    src: 'audio/forest-dawn.mp3',
    tone: 'bg-chart-5',
    note: '鸟鸣、溪流与风，适合清早背单词。',
  },
  {
    id: 't10',
    title: '白噪音风扇',
    artist: '自习室电台',
    src: 'audio/fan-white.mp3',
    tone: 'bg-chart-4',
    note: '均匀的风扇声，宿舍再吵也能划出一块安静。',
  },
  {
    id: 't11',
    title: '城市夜雨',
    artist: '自习室电台',
    src: 'audio/metro-rain.mp3',
    tone: 'bg-chart-2',
    note: '窗外雨声与远处车流，晚上刷题听最稳。',
  },
];
