/**
 * The homepage introduction spoken by the Nilaa AI teacher (ADR-037).
 * The server voices only this fixed text, so the recording route cannot be used as a
 * general text-to-speech service.
 */
export const INTRO_SCRIPT =
  "Hello! I'm Nilaa, your AI teacher and learning companion. " +
  "I teach every subject from Class 6 to Class 12, and I'll help you prepare for JEE Main, JEE Advanced and NEET. " +
  "Choose any topic, and I'll explain it step by step on the whiteboard, answer your doubts out loud, and practise with you until it clicks. " +
  "So, which topic shall we start with today?";

/** The EduConnect welcome video, voiced by the same Nilaa AI teacher. */
export const EDUCONNECT_SCRIPT =
  "Hello, and welcome to EduConnect — the global network for school leaders, built by Nilaa AI and Go4Guru. " +
  "Think of it as LinkedIn, made just for education. Principals, teachers, schools and education vendors from around the world, all in one place. " +
  "Build your professional profile, connect with fellow leaders, and follow the schools that inspire you. " +
  "Your home feed brings it all together. Share your school's proudest moments in photos and videos, write articles about what works in your classroom, and like and comment on posts from educators everywhere. Education news from around the world arrives right in your feed, too. " +
  "Looking for your next role? Search school jobs worldwide, and see the jobs that match you, the moment you sign in. " +
  "Schools can post what they need, and trusted vendors respond with quotations, with an AI assistant to help vendors along the way. " +
  "And with My School and MyTuty, running your school and supporting your teachers is just one click away. " +
  "EduConnect. Connecting school leaders, empowering global education. " +
  "Join free today, and let's shape the future of learning together.";

export type RecordingScriptId = "intro" | "educonnect";

export interface RecordingScript {
  id: RecordingScriptId;
  title: string;
  /** Text shown in captions. */
  text: string;
  /** Text sent to the voice: the same words, spelled so names are read correctly. */
  spoken: string;
  fileName: string;
}

/**
 * The only texts the recorder will voice (ADR-037, ADR-041). The route accepts an id from
 * this list, never free text, so it cannot be used as a general text-to-speech service.
 */
export const RECORDING_SCRIPTS: Record<RecordingScriptId, RecordingScript> = {
  intro: {
    id: "intro",
    title: "Homepage introduction",
    text: INTRO_SCRIPT,
    spoken: INTRO_SCRIPT,
    fileName: "nilaa-intro.webm",
  },
  educonnect: {
    id: "educonnect",
    title: "EduConnect welcome",
    text: EDUCONNECT_SCRIPT,
    spoken: EDUCONNECT_SCRIPT.replace(/Go4Guru/g, "Go for Guru")
      .replace(/MyTuty/g, "My Tuty")
      .replace(/ — /g, ", "),
    fileName: "educonnect-welcome.webm",
  },
};

export function recordingScript(id: unknown): RecordingScript | null {
  if (id === undefined || id === null || id === "") return RECORDING_SCRIPTS.intro;
  return typeof id === "string" && id in RECORDING_SCRIPTS
    ? RECORDING_SCRIPTS[id as RecordingScriptId]
    : null;
}

/** Roles allowed to record the homepage introduction. */
export const INTRO_RECORDER_ROLES = ["platform_admin", "content_admin"] as const;

/**
 * Admins may record, and so may the email addresses listed in the INTRO_RECORDER_EMAILS
 * server setting (comma-separated). The list is read on the server only.
 */
export function canRecordIntro(
  roles: readonly string[],
  email?: string | null,
  allowedEmails: string = process.env.INTRO_RECORDER_EMAILS ?? ""
): boolean {
  if (roles.some((role) => (INTRO_RECORDER_ROLES as readonly string[]).includes(role))) return true;
  const normalized = email?.trim().toLowerCase();
  if (!normalized) return false;
  return allowedEmails
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(normalized);
}
