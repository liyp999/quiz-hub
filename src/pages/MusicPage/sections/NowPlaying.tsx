import {
  AudioLines,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import { usePlayer } from '@/lib/player-context';
import { formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Slider } from '@/components/ui/slider';
import TrackCover from '@/components/player/TrackCover';

export default function NowPlaying() {
  const player = usePlayer();
  const { current, index, isPlaying, progress, duration, volume, repeat, tracks } = player;

  if (!current) {
    return (
      <section className="mt-8 rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        还没有正在播放的曲目，从下方挑一首开始听吧。
      </section>
    );
  }

  return (
    <section className="mt-8 grid gap-5 rounded-xl border border-border bg-card p-5 md:grid-cols-[auto_1fr] md:items-center md:p-6">
      <TrackCover track={current} index={index} big />

      <div className="min-w-0">
        <p className="flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] text-muted-foreground">
          <AudioLines className="size-3.5" />
          NOW PLAYING · {index + 1}/{tracks.length}
        </p>
        <h2 className="mt-1.5 font-serif text-2xl text-foreground">{current.title}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{current.artist}</p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{current.note}</p>

        <div className="mt-4">
          <Slider
            value={[Math.min(progress, duration || 0)]}
            max={duration || 0}
            step={1}
            onValueChange={(value) => player.seek(value[0])}
            aria-label="播放进度"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-muted-foreground">
            <span>{formatTime(progress)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={player.prev}
            className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            aria-label="上一首"
          >
            <SkipBack className="size-4" />
          </button>
          <button
            type="button"
            onClick={player.toggle}
            className="grid size-11 place-items-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105"
            aria-label={isPlaying ? '暂停' : '播放'}
          >
            {isPlaying ? <Pause className="size-5" /> : <Play className="size-5" />}
          </button>
          <button
            type="button"
            onClick={player.next}
            className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            aria-label="下一首"
          >
            <SkipForward className="size-4" />
          </button>
          <button
            type="button"
            onClick={player.toggleRepeat}
            className={cn(
              'ml-1 grid size-9 place-items-center rounded-full transition-colors',
              repeat
                ? 'bg-accent/70 text-accent-foreground'
                : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
            )}
            aria-label={repeat ? '关闭单曲循环' : '开启单曲循环'}
            aria-pressed={repeat}
          >
            <Repeat className="size-4" />
          </button>

          <div className="ml-auto flex items-center gap-2">
            <Volume2 className="size-4 text-muted-foreground" />
            <Slider
              value={[volume * 100]}
              max={100}
              step={1}
              onValueChange={(value) => player.changeVolume(value[0] / 100)}
              className="w-24"
              aria-label="音量"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
