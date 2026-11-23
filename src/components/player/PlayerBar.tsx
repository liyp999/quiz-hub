import { Link } from 'react-router-dom';
import { Pause, Play, SkipBack, SkipForward, Volume2, AudioLines } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { usePlayer } from '@/lib/player-context';
import { formatTime } from '@/lib/format';
import { Slider } from '@/components/ui/slider';
import TrackCover from '@/components/player/TrackCover';

export default function PlayerBar() {
  const isMobile = useIsMobile();
  const player = usePlayer();
  const { current, index, isPlaying, progress, duration, volume } = player;
  const percent = duration > 0 ? Math.min(100, (progress / duration) * 100) : 0;

  return (
    <div
      className="fixed inset-x-0 z-40 border-t border-border/70 bg-card/70 backdrop-blur-xl"
      style={{ bottom: isMobile ? '56px' : '0px' }}
    >
      {isMobile ? (
        <div className="absolute inset-x-0 top-0 h-[2px] bg-border">
          <div className="h-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
        </div>
      ) : null}

      <div className="mx-auto flex h-16 items-center gap-3 px-4 md:h-[72px] md:pl-[272px] md:pr-8">
        <Link to="/music" className="flex min-w-0 items-center gap-3">
          {current ? <TrackCover track={current} index={index} /> : null}
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">
              {current ? current.title : '选一首曲子'}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {current ? current.artist : '做题时放点声音'}
            </p>
          </div>
        </Link>

        <div className="ml-auto flex items-center gap-1.5 md:gap-2">
          {isMobile ? null : (
            <button
              type="button"
              onClick={player.prev}
              className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              aria-label="上一首"
            >
              <SkipBack className="size-4" />
            </button>
          )}
          <button
            type="button"
            onClick={player.toggle}
            className="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105"
            aria-label={isPlaying ? '暂停' : '播放'}
          >
            {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
          </button>
          <button
            type="button"
            onClick={player.next}
            className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            aria-label="下一首"
          >
            <SkipForward className="size-4" />
          </button>
        </div>

        {isMobile ? (
          <Link
            to="/music"
            className="grid size-9 place-items-center rounded-full text-muted-foreground hover:text-foreground"
            aria-label="查看播放列表"
          >
            <AudioLines className="size-4" />
          </Link>
        ) : (
          <div className="hidden flex-1 items-center gap-3 md:flex">
            <span className="w-10 text-right font-mono text-xs text-muted-foreground">
              {formatTime(progress)}
            </span>
            <Slider
              value={[Math.min(progress, duration || 0)]}
              max={duration || 0}
              step={1}
              onValueChange={(value) => player.seek(value[0])}
              className="max-w-xs"
              aria-label="播放进度"
            />
            <span className="w-10 font-mono text-xs text-muted-foreground">
              {formatTime(duration)}
            </span>
            <div className="ml-2 flex items-center gap-2">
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
        )}
      </div>
    </div>
  );
}
