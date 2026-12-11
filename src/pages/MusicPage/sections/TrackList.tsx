import { Play } from 'lucide-react';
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
            内置 {tracks.length} 首氛围曲与原创轻音乐，站内自带，打开就能听。
          </p>
        </div>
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
                  'flex w-full items-center gap-2.5 rounded-lg px-2 py-3 text-left transition-colors',
                  active ? 'bg-secondary/40 text-foreground' : 'text-foreground/90 hover:bg-secondary/30',
                )}
              >
                <span className="w-5 font-mono text-[11px] text-muted-foreground">
                  {`${i + 1}`.padStart(2, '0')}
                </span>
                <TrackCover track={track} index={i} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{track.title}</span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                    {track.artist} · {track.note}
                  </span>
                </span>
                {active ? (
                  <span className="shrink-0 font-mono text-[10px] tracking-wider text-primary">
                    {isPlaying ? 'PLAY' : 'PAUSE'}
                  </span>
                ) : (
                  <Play className="size-3 shrink-0 text-muted-foreground" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
