import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { PlayerContext } from '@/lib/player-context';
import { loadSettings, saveSettings } from '@/lib/progress';
import { TRACKS, type ITrack } from '@/data/tracks';
import { TUNES } from '@/data/playlist';
import { fetchMusicTracks, type ITrackRow } from '@/lib/content';

interface PlayerProviderProps {
  children: ReactNode;
}

/** 内置兜底曲目（服务端不可用时使用），与数据库迁移模板一致 */
const FALLBACK_TRACKS: ITrack[] = [
  ...TRACKS,
  ...TUNES.map((tune) => ({
    id: `tune-${tune.id}`,
    title: tune.title,
    artist: tune.artist,
    src: tune.src,
    tone: tune.tone,
    note: tune.note,
  })),
];

/** 服务端曲目行 -> 播放器条目。音频统一走 /api/audio/ 流。 */
function rowToTrack(row: ITrackRow): ITrack {
  const fileName = row.src.startsWith('audio/') ? row.src.slice(6) : row.src;
  return {
    id: row.id,
    title: row.title,
    artist: row.artist,
    note: row.note,
    tone: row.tone,
    src: `/api/audio/${encodeURIComponent(fileName)}`,
  };
}

export default function PlayerProvider({ children }: PlayerProviderProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [tracks, setTracks] = useState<ITrack[]>(FALLBACK_TRACKS);
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(() => loadSettings().volume);
  const [repeat, setRepeat] = useState(() => loadSettings().repeat);

  const current = tracks[index] ?? null;
  const currentUrl = current
    ? current.src.startsWith('/api/')
      ? current.src
      : `${(import.meta.env.MIAODA_CLIENT_BASE_PATH || '').replace(/\/$/, '')}/${current.src.replace(/^\//, '')}`
    : '';

  // 拉取服务端曲目；失败时保留内置兜底
  useEffect(() => {
    let alive = true;
    fetchMusicTracks()
      .then((data) => {
        if (!alive || !Array.isArray(data.tracks) || data.tracks.length === 0) return;
        setTracks(data.tracks.map(rowToTrack));
        setIndex((prev) => Math.min(prev, data.tracks.length - 1));
      })
      .catch(() => { /* 离线/后端不可用：保留内置曲目 */ });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      void el.play().catch(() => setIsPlaying(false));
    } else {
      el.pause();
    }
  }, [isPlaying, index]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  const goTo = useCallback((target: number) => {
    if (tracks.length === 0) return;
    const nextIndex = ((target % tracks.length) + tracks.length) % tracks.length;
    setIndex(nextIndex);
    setProgress(0);
    setDuration(0);
    setIsPlaying(true);
  }, [tracks.length]);

  const playTune = useCallback((tuneId: string) => {
    // 服务端曲目 id 可能是 a1/b1，也可能是 tune-a1，两种都尝试匹配
    const candidates = [`tune-${tuneId}`, tuneId];
    const at = tracks.findIndex((track) => candidates.includes(track.id));
    if (at < 0) return false;
    goTo(at);
    return true;
  }, [tracks, goTo]);

  const player = {
    tracks,
    current,
    index,
    isPlaying,
    progress,
    duration,
    volume,
    repeat,
    playAt: goTo,
    toggle: () => setIsPlaying((prev) => !prev),
    next: () => goTo(index + 1),
    prev: () => goTo(index - 1),
    seek: (seconds: number) => {
      const el = audioRef.current;
      if (!el) return;
      el.currentTime = seconds;
      setProgress(seconds);
    },
    changeVolume: (value: number) => {
      const rounded = Math.min(1, Math.max(0, value));
      setVolume(rounded);
      saveSettings({ volume: rounded });
    },
    toggleRepeat: () => {
      const nextValue = !repeat;
      setRepeat(nextValue);
      saveSettings({ repeat: nextValue });
    },
    playTune,
  };

  return (
    <PlayerContext.Provider value={player}>
      {children}
      <audio
        ref={audioRef}
        src={currentUrl}
        preload="metadata"
        onTimeUpdate={(event) => setProgress(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
        onError={() => setIsPlaying(false)}
        onEnded={() => {
          const el = audioRef.current;
          if (!el) return;
          if (repeat) {
            el.currentTime = 0;
            void el.play();
            return;
          }
          goTo(index + 1);
        }}
      />
    </PlayerContext.Provider>
  );
}
