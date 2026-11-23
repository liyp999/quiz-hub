import { Play, Upload } from 'lucide-react';
import { usePlayer } from '@/lib/player-context';
import { cn } from '@/lib/utils';
import TrackCover from '@/components/player/TrackCover';

export default function TrackList() {
  const player = usePlayer();
  const { tracks, index, isPlaying } = player;

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl text-foreground">播放列表</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            内置 {tracks.filter((t) => !t.local).length} 首氛围曲，也可以把自己电脑里的歌加进来。
          </p>
        </div>
        <label className="flex cursor-pointer items-center gap-1.5 rounded-md border border-border px-3 py-2 text-xs text-foreground transition-colors hover:border-primary">
          <Upload className="size-3.5" />
          添加本地歌曲
          <input
            type="file"
            accept="audio/*"
            multiple
            className="sr-only"
            onChange={(event) => {
              player.importFiles(event.target.files);
              event.target.value = '';
            }}
          />
        </label>
      </div>

      <ul className="mt-4 divide-y divide-border border-y border-border">
        {tracks.map((track, i) => {
          const active = i === index;
          return (
            <li key={track.id}>
              <button
                type="button"
                onClick={() => player.playAt(i)}
                className={cn(
                  'flex w-full items-center gap-3 py-3 text-left transition-colors',
                  active ? 'text-foreground' : 'text-foreground/80 hover:text-foreground',
                )}
              >
                <span className="w-5 font-mono text-[11px] text-muted-foreground">
                  {`${i + 1}`.padStart(2, '0')}
                </span>
                <TrackCover track={track} index={i} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm">{track.title}</span>
                    {track.local ? (
                      <span className="rounded-sm bg-secondary px-1.5 py-0.5 font-mono text-[9px] tracking-wider text-muted-foreground">
                        本地
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                    {track.artist} · {track.note}
                  </span>
                </span>
                {active ? (
                  <span className="shrink-0 font-mono text-[10px] tracking-[0.12em] text-primary">
                    {isPlaying ? 'PLAYING' : 'PAUSED'}
                  </span>
                ) : (
                  <Play className="size-4 shrink-0 text-muted-foreground" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
