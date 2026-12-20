export type EntryProgress = { completed: number; total: number; timedOut: boolean };
export type EntryAsset = (signal: AbortSignal) => Promise<unknown>;

/** A slow or missing optional asset must never keep the game on this screen. */
export async function prepareEntryAssets(
  jobs: readonly EntryAsset[],
  onProgress: (progress: EntryProgress) => void,
  deadlineMs = 5500,
  external?: AbortSignal,
): Promise<void> {
  if (external?.aborted) return;
  const controller = new AbortController();
  let completed = 0;
  let settled = false;
  const report = (timedOut = false) => onProgress({ completed, total: jobs.length, timedOut });
  report();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cancel: (() => void) | undefined;
  try {
    const deadline = new Promise<'timeout' | 'cancelled'>(resolve => {
      timer = setTimeout(() => resolve('timeout'), deadlineMs);
      cancel = () => resolve('cancelled');
      external?.addEventListener('abort', cancel, { once: true });
    });
    const work = Promise.allSettled(jobs.map(async job => {
      try {
        await job(controller.signal);
      } finally {
        if (!settled && !external?.aborted) {
          ++completed;
          report();
        }
      }
    }));
    const result = await Promise.race([work, deadline]);
    settled = true;
    if (result === 'timeout' && !external?.aborted) report(true);
  } finally {
    settled = true;
    controller.abort();
    if (timer !== undefined) clearTimeout(timer);
    if (cancel) external?.removeEventListener('abort', cancel);
  }
}
