import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { loadSettings, saveSettings } from '@/lib/progress';
import { TRACKS, type ITrack } from '@/data/tracks';
import { TUNES } from '@/data/playlist';
import { fetchMusicTracks, type ITrackRow } from '@/lib/content';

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

export const usePlayerStore = defineStore('player', () => {
  const tracks = ref<ITrack[]>(FALLBACK_TRACKS);
  const index = ref(0);
  const isPlaying = ref(false);
  const progress = ref(0);
  const duration = ref(0);
  const volume = ref(loadSettings().volume);
  const repeat = ref(loadSettings().repeat);

  // 由 GlobalAudio 组件注入真实 audio 元素引用
  const audioEl = ref<HTMLAudioElement | null>(null);

  const current = computed(() => tracks.value[index.value] ?? null);
  const currentUrl = computed(() => {
    const c = current.value;
    if (!c) return '';
    if (c.src.startsWith('/api/')) return c.src;
    const base = (import.meta.env.MIAODA_CLIENT_BASE_PATH || '').replace(/\/$/, '');
    return `${base}/${c.src.replace(/^\//, '')}`;
  });

  async function init() {
    try {
      const data = await fetchMusicTracks();
      if (Array.isArray(data.tracks) && data.tracks.length > 0) {
        tracks.value = data.tracks.map(rowToTrack);
        index.value = Math.min(index.value, data.tracks.length - 1);
      }
    } catch {
      // 离线/后端不可用：保留内置曲目
    }
  }

  function syncPlaying() {
    const el = audioEl.value;
    if (!el) return;
    if (isPlaying.value) void el.play().catch(() => (isPlaying.value = false));
    else el.pause();
  }

  function goTo(target: number) {
    if (tracks.value.length === 0) return;
    const next = ((target % tracks.value.length) + tracks.value.length) % tracks.value.length;
    index.value = next;
    progress.value = 0;
    duration.value = 0;
    isPlaying.value = true;
  }

  function playTune(tuneId: string): boolean {
    const candidates = [`tune-${tuneId}`, tuneId];
    const at = tracks.value.findIndex((t) => candidates.includes(t.id));
    if (at < 0) return false;
    goTo(at);
    return true;
  }

  function toggle() {
    isPlaying.value = !isPlaying.value;
  }
  const next = () => goTo(index.value + 1);
  const prev = () => goTo(index.value - 1);
  function seek(seconds: number) {
    const el = audioEl.value;
    if (!el) return;
    el.currentTime = seconds;
    progress.value = seconds;
  }
  function changeVolume(value: number) {
    const rounded = Math.min(1, Math.max(0, value));
    volume.value = rounded;
    if (audioEl.value) audioEl.value.volume = rounded;
    saveSettings({ volume: rounded });
  }
  function toggleRepeat() {
    repeat.value = !repeat.value;
    saveSettings({ repeat: repeat.value });
  }
  function onEnded() {
    if (repeat.value) {
      if (audioEl.value) audioEl.value.currentTime = 0;
      void audioEl.value?.play();
      return;
    }
    goTo(index.value + 1);
  }

  return {
    tracks, index, isPlaying, progress, duration, volume, repeat, audioEl,
    current, currentUrl, init, syncPlaying, goTo, playTune, toggle, next, prev,
    seek, changeVolume, toggleRepeat, onEnded,
  };
});
