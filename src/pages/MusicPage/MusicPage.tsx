import NowPlaying from './sections/NowPlaying';
import TrackList from './sections/TrackList';
import TuneList from './sections/TuneList';

export default function MusicPage() {
  return (
    <div className="mx-auto max-w-4xl px-5 pt-9 md:px-10 md:pt-14">
      <p className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground">
        SELF-STUDY RADIO
      </p>
      <h1 className="mt-4 text-[2.1rem] leading-[1.15] text-foreground md:text-[3rem]">
        做题的时候，<span className="marker">耳朵别闲着</span>
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
        十一首几乎没有旋律起伏的氛围曲与白噪音，戴上耳机就能一路刷下去。想听周杰伦、王力宏，
        下面两套歌单已经把曲目排好了，导入你自己的音频文件就能播放。
      </p>

      <NowPlaying />
      <TrackList />
      <TuneList />

      <p className="mt-10 border-t border-border pt-4 text-[11px] leading-relaxed text-muted-foreground">
        内置曲目为本站生成的氛围音乐；华语金曲只提供曲目单，原曲音频需你自行导入。
        本地导入的歌曲只在本机本次打开期间有效，刷新页面后会从列表里消失，但不会影响答题记录。
      </p>
    </div>
  );
}
