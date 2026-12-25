/**
 * SpriteX Remix project: BPM grid, three opponent faces, and timed phases
 * for the 90s Makeover battle page.
 */

export type FaceId = "before" | "makeover" | "final";
export type PhaseId = "before" | "makeover" | "final" | "trio";

export type RemixFace = {
  id: FaceId;
  label: string;
  src: string;
  callout: string;
};

export type RemixPhase = {
  id: PhaseId;
  start: number;
  end: number;
  face: FaceId | "trio";
  callout: string;
};

export type RemixProject = {
  id: string;
  title: string;
  subtitle: string;
  bpm: number;
  beatsPerBar: number;
  duration: number;
  fps: number;
  faces: RemixFace[];
  phases: RemixPhase[];
  comment: string;
  arcade: {
    title: string;
    badge: string;
    lap: string;
  };
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

export function assertProject(raw: unknown): RemixProject {
  if (!isRecord(raw)) throw new Error("Remix project must be an object");
  const faces = raw.faces;
  const phases = raw.phases;
  if (!Array.isArray(faces) || faces.length !== 3) {
    throw new Error("Remix project needs exactly three opponent faces");
  }
  if (!Array.isArray(phases) || phases.length < 4) {
    throw new Error("Remix project needs before / makeover / final / trio phases");
  }
  const project = raw as unknown as RemixProject;
  if (!(project.bpm > 0)) throw new Error("bpm must be positive");
  if (!(project.duration > 0)) throw new Error("duration must be positive");
  if (!(project.beatsPerBar > 0)) throw new Error("beatsPerBar must be positive");
  const ids = new Set(project.faces.map((f) => f.id));
  for (const id of ["before", "makeover", "final"] as FaceId[]) {
    if (!ids.has(id)) throw new Error(`missing face ${id}`);
  }
  for (const phase of project.phases) {
    if (!(phase.end > phase.start)) throw new Error(`phase ${phase.id} has empty range`);
  }
  return project;
}

export function beatLen(project: RemixProject) {
  return 60 / project.bpm;
}

export function beatAt(project: RemixProject, t: number) {
  return Math.max(0, t) / beatLen(project);
}

export function phaseAt(project: RemixProject, t: number): RemixPhase {
  const clamped = ((t % project.duration) + project.duration) % project.duration;
  for (const phase of project.phases) {
    if (clamped >= phase.start && clamped < phase.end) return phase;
  }
  return project.phases[project.phases.length - 1];
}

export function faceById(project: RemixProject, id: FaceId) {
  const face = project.faces.find((f) => f.id === id);
  if (!face) throw new Error(`unknown face ${id}`);
  return face;
}
