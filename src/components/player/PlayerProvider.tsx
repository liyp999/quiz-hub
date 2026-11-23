import { useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { PlayerContext } from '@/lib/player-context';
import { assetUrl } from '@/lib/assets';
import { loadSettings, saveSettings } from '@/lib/progress';
import { TRACKS, type ITrack } from '@/data/tracks';
import type { ITune } from '@/data/playlist';

interface PlayerProviderProps {
  children: ReactNode;
}

export default function PlayerProvider({ children }: PlayerProviderProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [tracks, setTracks] = useState<ITrack[]>(TRACKS);
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(() => loadSettings().volume);
  const [repeat, setRepeat] = useState(() => loadSettings().repeat);

  const current = tracks[index] ?? null;
  const importedTuneIds = tracks
    .filter((track) => track.id.startsWith('tune-'))
    .map((track) => track.id.slice('tune-'.length));
  const currentUrl = current
    ? current.local
      ? current.src
      : assetUrl(current.src)
    : '';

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

  const tuneIndex = (tuneId: string) => {
    const at = tracks.findIndex((track) => track.id === `tune-${tuneId}`);
    return at >= 0 ? at : undefined;
  };

  const attachTune = (tune: ITune, file: File) => {
    if (!file.type.startsWith('audio/')) {
      toast.error('这个文件不是音频，换一个 mp3、m4a 或 wav 试试');
      return;
    }
    const entry: ITrack = {
      id: `tune-${tune.id}`,
      title: tune.title,
      artist: tune.artist,
      src: URL.createObjectURL(file),
      tone: tune.tone,
      note: '版权曲目，音频来自你本机导入的文件，本次打开有效。',
      local: true,
    };
    const at = tuneIndex(tune.id);
    setTracks((prev) =>
      at !== undefined
        ? prev.map((track, i) => (i === at ? entry : track))
        : [...prev, entry],
    );
    setIndex(at !== undefined ? at : tracks.length);
    setProgress(0);
    setDuration(0);
    setIsPlaying(true);
    toast.success(`《${tune.title}》已入列，正在播放`);
  };

  const playTune = (tune: ITune) => {
    const at = tuneIndex(tune.id);
    if (at === undefined) return false;
    goTo(at);
    return true;
  };

  const goTo = (target: number) => {
    if (tracks.length === 0) return;
    const nextIndex = ((target % tracks.length) + tracks.length) % tracks.length;
    setIndex(nextIndex);
    setProgress(0);
    setDuration(0);
    setIsPlaying(true);
  };

  const player = {
    tracks,
    current,
    index,
    isPlaying,
    progress,
    duration,
    volume,
    repeat,
    importedTuneIds,
    playAt: (target: number) => goTo(target),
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
    tuneIndex,
    attachTune,
    playTune,
    importFiles: (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const list = Array.from(files).filter((file) => file.type.startsWith('audio/'));
      if (list.length === 0) {
        toast.error('没有识别到音频文件，请选择 mp3、m4a、wav 等格式');
        return;
      }
      const stamp = Date.now();
      const added: ITrack[] = list.map((file, i) => ({
        id: `local-${stamp}-${i}`,
        title: file.name.replace(/\.[^.]+$/, ''),
        artist: '本地导入',
        src: URL.createObjectURL(file),
        tone: 'bg-chart-4',
        note: '来自你电脑里的文件，只在本机本次打开时有效。',
        local: true,
      }));
      setTracks((prev) => [...prev, ...added]);
      toast.success(`已加入 ${added.length} 首本地曲目`);
    },
  };

  return (
    <PlayerContext.Provider value={player}>
      {children}
      <audio
        ref={audioRef}
        src={currentUrl}
        preload="metadata"
        onTimeUpdate={(event) =>
          setProgress(event.currentTarget.currentTime)
        }
        onLoadedMetadata={(event) =>
          setDuration(event.currentTarget.duration || 0)
        }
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
