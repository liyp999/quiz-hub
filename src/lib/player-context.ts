import { createContext, useContext } from 'react';
import type { ITrack } from '@/data/tracks';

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
  playAt: (index: number) => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number) => void;
  changeVolume: (value: number) => void;
  toggleRepeat: () => void;
  /** 播放一首站内曲目（传曲目 ID） */
  playTune: (tuneId: string) => boolean;
}

export const PlayerContext = createContext<IPlayerApi | null>(null);

export function usePlayer(): IPlayerApi {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error('usePlayer 只能在 PlayerProvider 内使用');
  }
  return ctx;
}
