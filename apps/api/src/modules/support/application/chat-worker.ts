export const CHAT_TICK_MS = 30_000;

export function createChatWorker(d: { tick: () => Promise<unknown>; intervalMs?: number }) {
  let polling: ReturnType<typeof setInterval> | undefined;
  let active: Promise<void> | undefined;
  let stopped = false;

  const run = () => {
    if (stopped || active) return;
    active = d.tick()
      .then(() => undefined, (error: unknown) => {
        console.error("Support chat tick failed:", error instanceof Error ? error.message : error);
      })
      .finally(() => { active = undefined; });
  };

  return {
    start() {
      if (polling) return;
      stopped = false;
      polling = setInterval(run, d.intervalMs ?? CHAT_TICK_MS);
      run();
    },
    async stop() {
      stopped = true;
      clearInterval(polling);
      polling = undefined;
      await active;
    },
  };
}

export type ChatWorker = ReturnType<typeof createChatWorker>;
