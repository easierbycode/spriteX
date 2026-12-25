/**
 * SpriteX music-video project: the same shape MV Creator saves
 * (version, bpm, offset, beatsPerBar, lanes of subtitle / image / event clips,
 * arcade credits). A production is what the player actually fires.
 */

export const KINDS = ["subtitle", "image", "event"] as const;
export type LaneKind = (typeof KINDS)[number];

export type SubtitleClip = {
  id: string;
  start: number;
  end?: number;
  len?: number;
  text: string;
  who?: string;
};

export type EventClip = {
  id: string;
  start: number;
  len?: number;
  type: string;
  data?: string;
};

export type ImageClip = {
  id: string;
  start: number;
  len: number;
  src: string;
  name?: string;
  x?: number;
  y?: number;
  scale?: number;
  frames?: number;
  fps?: number;
};

export type Lane = {
  id: string;
  kind: LaneKind;
  name: string;
  muted?: boolean;
  clips: Array<SubtitleClip | EventClip | ImageClip>;
};

export type MvProject = {
  version: number;
  id: string;
  title: string;
  bpm: number;
  offset: number;
  beatsPerBar: number;
  duration: number;
  aspect: string;
  snap: string;
  audio: {
    name: string;
    duration: number;
    url?: string;
    youtubeId?: string;
  } | null;
  lanes: Lane[];
  triggers: unknown[];
  party: boolean;
  cloud: unknown;
  arcade?: {
    on: boolean;
    title: string;
    artist: string;
    subtitle: string;
  };
  palette?: {
    blue: string;
    dakar: string;
    white: string;
  };
};

export type Cue = {
  id: string;
  start: number;
  end: number;
  text: string;
  who: string;
};

export type MvEvent = {
  at: number;
  type: string;
  id: string;
  for?: number;
  scene?: string;
  [key: string]: unknown;
};

export type Production = {
  title: string;
  duration: number;
  offset: number;
  beatsPerBar: number;
  bpm: number;
  youtubeId: string;
  cues: Cue[];
  events: MvEvent[];
};

export const beatLen = (p: { bpm: number }) => 60 / (p.bpm || 120);
export const barLen = (p: { bpm: number; beatsPerBar: number }) =>
  beatLen(p) * (p.beatsPerBar || 4);

/** Fractional beat at time t (beat 0 is the offset). */
export const beatAt = (p: { bpm: number; offset: number }, t: number) =>
  (t - (p.offset || 0)) / beatLen(p);

export function barBeat(
  p: { bpm: number; offset: number; beatsPerBar: number },
  t: number
): string {
  const b = Math.floor(beatAt(p, t) + 1e-6);
  const per = p.beatsPerBar || 4;
  const bar = Math.floor(Math.max(0, b) / per);
  const beat = ((b % per) + per) % per;
  return `${bar + 1}.${beat + 1}`;
}

export function round(n: number): number {
  return Math.round(Number(n || 0) * 1000) / 1000;
}

function clipEnd(c: { start: number; end?: number; len?: number }): number {
  if (typeof c.end === "number") return c.end;
  return c.start + Math.max(0.05, c.len ?? 0);
}

function eventData(clip: EventClip): Record<string, unknown> {
  if (!clip.data || !String(clip.data).trim()) return {};
  try {
    const v = JSON.parse(clip.data);
    return v && typeof v === "object" && !Array.isArray(v) ? v : { value: v };
  } catch {
    return { value: String(clip.data) };
  }
}

export function toProduction(p: MvProject): Production {
  const cues: Cue[] = [];
  const events: MvEvent[] = [];
  for (const lane of p.lanes) {
    if (lane.muted) continue;
    for (const c of lane.clips) {
      if (lane.kind === "subtitle") {
        const sub = c as SubtitleClip;
        cues.push({
          id: sub.id,
          start: sub.start,
          end: round(clipEnd(sub)),
          text: sub.text,
          who: sub.who || "",
        });
      } else if (lane.kind === "event") {
        const ev = c as EventClip;
        events.push({
          ...eventData(ev),
          at: ev.start,
          type: ev.type || "hit",
          id: ev.id,
          ...(ev.len && ev.len > 0 ? { for: ev.len } : {}),
        });
      }
    }
  }
  cues.sort((a, b) => a.start - b.start);
  events.sort((a, b) => a.at - b.at);
  return {
    title: p.title,
    duration: round(p.duration),
    offset: p.offset || 0,
    beatsPerBar: p.beatsPerBar || 4,
    bpm: p.bpm || 120,
    youtubeId: p.audio?.youtubeId || "",
    cues,
    events,
  };
}

export function cueAt(cues: Cue[], t: number): Cue | null {
  for (const c of cues) {
    if (t >= c.start && t < c.end) return c;
  }
  return null;
}

export function sceneAt(events: MvEvent[], t: number): string {
  let scene = "intro";
  for (const e of events) {
    if (e.type !== "scene") continue;
    if (t + 1e-6 >= e.at) scene = String(e.scene || e.data || "intro");
  }
  return scene;
}

export function assertProject(raw: unknown): MvProject {
  if (!raw || typeof raw !== "object") throw new Error("Project JSON is empty.");
  const p = raw as MvProject;
  if (!p.title || !p.bpm || !p.duration) {
    throw new Error("Project needs title, bpm, and duration.");
  }
  if (!Array.isArray(p.lanes)) throw new Error("Project needs lanes.");
  if (!p.audio?.youtubeId) throw new Error("Project needs audio.youtubeId.");
  return p;
}
