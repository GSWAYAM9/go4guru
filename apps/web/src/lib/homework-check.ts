/**
 * Runs a homework check as a series of small requests so large, many-page homework works on the
 * hosted API (each request stays under the platform's size and time limits):
 *
 *   1. upload  – every file in chunks (a failed chunk is retried)
 *   2. create  – the server checks the files and splits them into pages
 *   3. read    – each page is read on its own, a few at a time; a busy AI is retried after a pause
 *   4. mark    – every question is marked once all pages are read
 *
 * The API calls are injected so this logic is unit-tested without a server.
 */
import type {
  HomeworkOcrPageOut,
  HomeworkSubjectSelection,
  HomeworkSubmissionDetailOut,
  HomeworkUploadSessionOut,
} from "@go4guru/contracts";

export type HomeworkCheckStage = "preparing" | "uploading" | "creating" | "reading" | "marking" | "done";

export interface HomeworkCheckProgress {
  stage: HomeworkCheckStage;
  /** 0..1 across the whole check, for a single progress bar. */
  fraction: number;
  message: string;
}

export interface HomeworkCheckApi {
  startUpload(payload: {
    filename: string;
    content_type: string | null;
    size_bytes: number;
  }): Promise<HomeworkUploadSessionOut>;
  putChunk(uploadId: string, index: number, chunk: Blob): Promise<HomeworkUploadSessionOut>;
  createSubmission(payload: {
    upload_ids: string[];
    title: string;
    selected_subject: HomeworkSubjectSelection;
    exam_track?: "SAT" | "ACT" | null;
    manual_transcript?: string;
  }): Promise<HomeworkSubmissionDetailOut>;
  readPage(submissionId: string, pageNo: number): Promise<HomeworkOcrPageOut>;
  evaluate(submissionId: string): Promise<HomeworkSubmissionDetailOut>;
  getSubmission(submissionId: string): Promise<HomeworkSubmissionDetailOut>;
}

export interface HomeworkCheckOptions {
  concurrency?: number;
  /** Wait before one automatic re-check of questions the AI could not mark (0 = off). */
  autoRecheckDelayMs?: number;
  /** Waits before retrying a busy page (ms). */
  retryDelaysMs?: number[];
  sleep?: (ms: number) => Promise<void>;
  onProgress?: (p: HomeworkCheckProgress) => void;
}

export interface HomeworkCheckResult {
  submission: HomeworkSubmissionDetailOut;
  /** Pages still unread after all retries (the AI was busy); marking did not run if non-empty. */
  unreadPages: number[];
}

const DEFAULT_RETRY_DELAYS = [3000, 8000, 15000, 25000];

/** Errors worth retrying: AI busy, rate limits, gateway timeouts and network failures. */
export function isRetryableError(err: unknown): boolean {
  const status = (err as { statusCode?: number } | null)?.statusCode;
  if (typeof status === "number") {
    return status === 429 || status === 502 || status === 503 || status === 504 || status === 0;
  }
  // fetch() network failures surface as TypeError without a status.
  return err instanceof TypeError;
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function withRetries<T>(
  fn: () => Promise<T>,
  delays: number[],
  sleep: (ms: number) => Promise<void>
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= delays.length || !isRetryableError(err)) throw err;
      await sleep(delays[attempt] ?? 5000);
    }
  }
}

// Stage weights for the single progress bar.
const W_UPLOAD = 0.25;
const W_CREATE = 0.05;
const W_READ = 0.5;

export async function uploadAndCreate(
  api: HomeworkCheckApi,
  input: {
    files: File[];
    title: string;
    selected_subject: HomeworkSubjectSelection;
    exam_track?: "SAT" | "ACT" | null;
    manual_transcript?: string;
  },
  opts: HomeworkCheckOptions = {}
): Promise<HomeworkSubmissionDetailOut> {
  const sleep = opts.sleep ?? defaultSleep;
  const delays = opts.retryDelaysMs ?? DEFAULT_RETRY_DELAYS;
  const report = opts.onProgress ?? (() => {});
  const totalBytes = Math.max(
    1,
    input.files.reduce((n, f) => n + f.size, 0)
  );
  let sentBytes = 0;
  const uploadIds: string[] = [];

  for (const [i, file] of input.files.entries()) {
    report({
      stage: "uploading",
      fraction: (sentBytes / totalBytes) * W_UPLOAD,
      message: `Uploading ${file.name} (${i + 1} of ${input.files.length})…`,
    });
    const session = await withRetries(
      () =>
        api.startUpload({
          filename: file.name,
          content_type: file.type || null,
          size_bytes: file.size,
        }),
      delays,
      sleep
    );
    for (let c = 0; c < session.chunk_count; c++) {
      const chunk = file.slice(c * session.chunk_size, (c + 1) * session.chunk_size);
      await withRetries(() => api.putChunk(session.upload_id, c, chunk), delays, sleep);
      sentBytes += chunk.size;
      report({
        stage: "uploading",
        fraction: (sentBytes / totalBytes) * W_UPLOAD,
        message: `Uploading ${file.name} (${i + 1} of ${input.files.length})…`,
      });
    }
    uploadIds.push(session.upload_id);
  }

  report({
    stage: "creating",
    fraction: W_UPLOAD,
    message: "Checking the files and splitting them into pages…",
  });
  return api.createSubmission({
    upload_ids: uploadIds,
    title: input.title,
    selected_subject: input.selected_subject,
    ...(input.exam_track ? { exam_track: input.exam_track } : {}),
    ...(input.manual_transcript ? { manual_transcript: input.manual_transcript } : {}),
  });
}

/** Read every pending page, then mark. Safe to call again to resume an unfinished check. */
export async function readAndMark(
  api: HomeworkCheckApi,
  submission: HomeworkSubmissionDetailOut,
  opts: HomeworkCheckOptions = {}
): Promise<HomeworkCheckResult> {
  const sleep = opts.sleep ?? defaultSleep;
  const delays = opts.retryDelaysMs ?? DEFAULT_RETRY_DELAYS;
  const report = opts.onProgress ?? (() => {});
  const concurrency = Math.max(1, opts.concurrency ?? 3);

  const pending = submission.ocr_pages
    .filter((p) => (p.read_status ?? "done") === "pending")
    .map((p) => p.page_no);
  const total = Math.max(1, submission.ocr_pages.length);
  let done = submission.ocr_pages.length - pending.length;
  const unread: number[] = [];
  const base = W_UPLOAD + W_CREATE;

  const tick = () =>
    report({
      stage: "reading",
      fraction: base + (done / total) * W_READ,
      message: `Reading page ${Math.min(done + 1, total)} of ${total}…`,
    });
  tick();

  const queue = [...pending];
  async function worker() {
    for (;;) {
      const pageNo = queue.shift();
      if (pageNo === undefined) return;
      try {
        await withRetries(() => api.readPage(submission.id, pageNo), delays, sleep);
      } catch (err) {
        if (!isRetryableError(err)) throw err;
        unread.push(pageNo);
      }
      done += 1;
      tick();
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length || 1) }, worker));

  if (unread.length > 0) {
    const latest = await api.getSubmission(submission.id);
    return { submission: latest, unreadPages: unread.sort((a, b) => a - b) };
  }

  report({
    stage: "marking",
    fraction: base + W_READ,
    message: "Marking every question… this can take up to a minute for long homework.",
  });
  let marked = await withRetries(() => api.evaluate(submission.id), delays.slice(0, 2), sleep);

  // If the AI marker was busy for some questions, wait once and re-check. The server re-marks
  // only the questions that were not marked, keeping the others.
  const recheckDelay = opts.autoRecheckDelayMs ?? 20000;
  if (recheckDelay > 0 && countNotMarked(marked) > 0) {
    report({
      stage: "marking",
      fraction: base + W_READ + 0.1,
      message: `The AI marker is busy. Trying the remaining questions again in ${Math.round(
        recheckDelay / 1000
      )} seconds…`,
    });
    await sleep(recheckDelay);
    try {
      marked = await api.evaluate(submission.id);
    } catch (err) {
      if (!isRetryableError(err)) throw err;
    }
  }
  report({ stage: "done", fraction: 1, message: "Done" });
  return { submission: marked, unreadPages: [] };
}

export async function runHomeworkCheck(
  api: HomeworkCheckApi,
  input: {
    files: File[];
    title: string;
    selected_subject: HomeworkSubjectSelection;
    exam_track?: "SAT" | "ACT" | null;
    manual_transcript?: string;
  },
  opts: HomeworkCheckOptions = {}
): Promise<HomeworkCheckResult> {
  const created = await uploadAndCreate(api, input, opts);
  return readAndMark(api, created, opts);
}

export function countNotMarked(submission: HomeworkSubmissionDetailOut): number {
  return (submission.latest_evaluation?.question_results ?? []).filter(
    (q) => q.status === "not_marked"
  ).length;
}

/** True when a stored submission still has pages to read (an interrupted check). */
export function hasUnreadPages(submission: HomeworkSubmissionDetailOut): boolean {
  return submission.ocr_pages.some((p) => p.read_status === "pending");
}
