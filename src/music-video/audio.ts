/**
 * Playback clock. Prefers the YouTube IFrame player for M6_MOTW8BCg.
 * If the embed cannot start (autoplay policy, blocked network, headless),
 * a BPM visualizer clock keeps the picture moving.
 */

export type PlayMode = "youtube" | "visualizer";

export type Clock = {
  mode: PlayMode;
  ready: boolean;
  play: () => Promise<void>;
  pause: () => void;
  seek: (t: number) => void;
  time: () => number;
  duration: () => number;
  playing: () => boolean;
  destroy: () => void;
};

type YTPlayer = {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (t: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
};

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: string | HTMLElement,
        opts: Record<string, unknown>
      ) => YTPlayer;
      PlayerState: { PLAYING: number; PAUSED: number; ENDED: number };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

function loadYouTubeApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    const timer = window.setTimeout(() => reject(new Error("YouTube API timeout")), 6000);
    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timer);
      prev?.();
      resolve();
    };
    if (!document.querySelector("script[data-yt-api]")) {
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.async = true;
      s.dataset.ytApi = "1";
      s.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error("YouTube API failed to load"));
      };
      document.head.appendChild(s);
    }
  });
}

export function createVisualizerClock(duration: number, startAt = 0): Clock {
  let t0 = performance.now();
  let offset = startAt;
  let running = false;
  return {
    mode: "visualizer",
    ready: true,
    async play() {
      if (!running) {
        t0 = performance.now();
        running = true;
      }
    },
    pause() {
      if (running) {
        offset = this.time();
        running = false;
      }
    },
    seek(t: number) {
      offset = Math.max(0, Math.min(duration, t));
      t0 = performance.now();
    },
    time() {
      if (!running) return offset;
      return Math.min(duration, offset + (performance.now() - t0) / 1000);
    },
    duration() {
      return duration;
    },
    playing() {
      return running;
    },
    destroy() {
      running = false;
    },
  };
}

export async function createYouTubeClock(
  mount: HTMLElement,
  videoId: string,
  duration: number
): Promise<Clock> {
  await loadYouTubeApi();
  const YT = window.YT;
  if (!YT) throw new Error("YouTube API missing");

  const player = await new Promise<YTPlayer>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("YouTube player timeout")), 8000);
    new YT.Player(mount, {
      videoId,
      width: "240",
      height: "135",
      playerVars: {
        autoplay: 0,
        controls: 1,
        rel: 0,
        modestbranding: 1,
        playsinline: 1,
        origin: window.location.origin,
      },
      events: {
        onReady: (e: { target: YTPlayer }) => {
          window.clearTimeout(timer);
          resolve(e.target);
        },
        onError: () => {
          window.clearTimeout(timer);
          reject(new Error("YouTube player error"));
        },
      },
    });
  });

  return {
    mode: "youtube",
    ready: true,
    async play() {
      player.playVideo();
    },
    pause() {
      player.pauseVideo();
    },
    seek(t: number) {
      player.seekTo(t, true);
    },
    time() {
      try {
        return player.getCurrentTime() || 0;
      } catch {
        return 0;
      }
    },
    duration() {
      try {
        return player.getDuration() || duration;
      } catch {
        return duration;
      }
    },
    playing() {
      try {
        return player.getPlayerState() === YT.PlayerState.PLAYING;
      } catch {
        return false;
      }
    },
    destroy() {
      try {
        player.destroy();
      } catch {
        /* ignore */
      }
    },
  };
}
