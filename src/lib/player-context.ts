import { createContext, useContext } from 'react';
import type { ITrack } from '@/data/tracks';
import type { ITune } from '@/data/playlist';

// EXPORTS: IPlayerApi, PlayerContext, usePlayer

export interface IPlayerApi {
  tracks: ITrack[];
  current: ITrack | null;
  index: number;
  isPlaying: boolean;
  progress: number;
  duration: number;
  volume: number;
  repeat: boolean;
  /** 华语金曲里已经导入过音频的曲目 id */
  importedTuneIds: string[];
  playAt: (index: number) => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number) => void;
  changeVolume: (value: number) => void;
  toggleRepeat: () => void;
  importFiles: (files: FileList | null) => void;
  /** 为华语金曲里的一首歌绑定本地音频，成功后自动开播 */
  attachTune: (tune: ITune, file: File) => void;
  /** 播放已经导入过的曲目；未导入返回 false */
  playTune: (tune: ITune) => boolean;
}

export const PlayerContext = createContext<IPlayerApi | null>(null);

export function usePlayer(): IPlayerApi {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error('usePlayer 只能在 PlayerProvider 内使用');
  }
  return ctx;
}
